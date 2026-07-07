import { Queue, Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import path from 'path';
import fs from 'fs/promises';
import { CodeGenerationService } from './codeExecutionService';
import { ProjectFileService } from './projectFileService';
import { prisma } from '../config/database';
import { cacheUtils } from '../config/redis';
import { logger } from '../utils/logger';

// 复用 Redis 连接配置
const redisConnection = new IORedis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  maxRetriesPerRequest: null
});

redisConnection.on('error', (err) => {
  logger.error('AI 代码生成队列 Redis 连接错误:', err.message);
});

// AI 代码生成队列
export const aiCodeGenQueue = new Queue('ai-code-generation', {
  connection: redisConnection as any
});

// 存储生成结果到 Redis（1 小时后过期）
const RESULT_PREFIX = 'ai:codegen:result:';

/**
 * 初始化 AI 代码生成 Worker
 */
export function initAICodeGenWorker() {
  const worker = new Worker(
    'ai-code-generation',
    async (job: Job) => {
      const { taskTitle, taskDescription } = job.data;

      await job.updateProgress({
        stage: 'generating',
        message: 'AI 正在分析需求并生成代码...',
        progress: 10
      });

      // 真正调用 AI 大模型生成代码
      const generatedFiles = await CodeGenerationService.generateCode(
        taskTitle,
        taskDescription || ''
      );

      if (!generatedFiles || generatedFiles.length === 0) {
        throw new Error('AI 代码生成返回为空');
      }

      await job.updateProgress({
        stage: 'saving',
        message: `已生成 ${generatedFiles.length} 个文件，正在保存结果...`,
        progress: 90
      });

      // 保存到数据库（codeProject）
      const codeProject = await prisma.codeProject.create({
        data: {
          name: `${taskTitle} - 自动生成的代码`,
          description: taskDescription,
          language: generatedFiles[0]?.language || 'typescript',
          files: {
            create: generatedFiles.map(file => ({
              filename: file.filename,
              language: file.language,
              code: file.code,
              description: file.description,
              testCode: file.testCode,
            })),
          },
          userId: job.data.userId,
        },
        include: {
          files: true,
        },
      });

      // 清除代码项目列表缓存
      await cacheUtils.del(`code:projects:${job.data.userId}`);

      // 写入文件系统（generated-projects/{projectId}）
      // 先清空目录，避免旧文件干扰
      const projectPath = path.join(process.cwd(), '..', 'generated-projects', codeProject.id);
      await fs.rm(projectPath, { recursive: true, force: true });
      await fs.mkdir(projectPath, { recursive: true });

      await ProjectFileService.writeFiles(
        codeProject.id,
        generatedFiles.map(f => ({ path: f.filename, content: f.code }))
      );

      // 保存结果到 Redis，1 小时后过期
      const resultData = {
        projectId: codeProject.id,
        files: generatedFiles,
        completedAt: new Date().toISOString()
      };

      await redisConnection.setex(
        `${RESULT_PREFIX}${job.id}`,
        3600,
        JSON.stringify(resultData)
      );

      await job.updateProgress({
        stage: 'completed',
        message: `✅ AI 代码生成完成！共 ${generatedFiles.length} 个文件`,
        progress: 100
      });

      return resultData;
    },
    { connection: redisConnection as any, concurrency: 2 }
  );

  worker.on('failed', (job, err) => {
    logger.error(`AI 代码生成任务 ${job?.id} 失败:`, (err as Error).message);
  });

  worker.on('completed', (job) => {
    logger.info(`AI 代码生成任务 ${job?.id} 完成`);
  });

  logger.info('AI 代码生成 Worker 已启动，并发数: 2');
}

/**
 * 投递 AI 代码生成任务到队列
 */
export async function enqueueAICodeGen(
  taskTitle: string,
  taskDescription: string,
  userId: string
): Promise<string> {
  const job = await aiCodeGenQueue.add(
    'generate',
    { taskTitle, taskDescription, userId },
    {
      attempts: 2,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 100,
      removeOnFail: 50
    }
  );

  logger.info(`AI 代码生成任务已加入队列: ${job.id}, 标题: ${taskTitle}`);
  return job.id as string;
}

/**
 * 获取 AI 代码生成任务状态
 */
export async function getAICodeGenStatus(jobId: string) {
  const job = await aiCodeGenQueue.getJob(jobId);
  if (!job) return null;

  const state = await job.getState();
  const progress = (job.progress as any) || {
    stage: 'queued',
    message: '等待执行...',
    progress: 0
  };

  let result = null;
  if (state === 'completed') {
    const resultStr = await redisConnection.get(`${RESULT_PREFIX}${jobId}`);
    if (resultStr) {
      result = JSON.parse(resultStr);
    }
  }

  return {
    jobId,
    state,
    progress,
    result,
    failedReason: job.failedReason
  };
}
