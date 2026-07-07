import { ProjectFileService } from './projectFileService';
import { DeploymentService } from './deploymentService';
import { CodeGenerationService } from './codeExecutionService';
import { prisma } from '../config/database';
import { logger } from '../utils/logger';
import { Queue, Worker, Job } from 'bullmq';
import IORedis from 'ioredis';

// 任务执行状态
export interface TaskExecutionState {
  taskId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled' | 'timeout';
  progress: number;
  logs: string[];
  result?: any;
  error?: string;
}

// 任务执行器接口
interface TaskExecutor {
  execute(task: any, projectId: string, updateProgress: (progress: number, log: string) => void, signal?: AbortSignal): Promise<any>;
}

// Redis 连接
const redisConnection = new IORedis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  maxRetriesPerRequest: null
});

redisConnection.on('error', (err) => {
  logger.error('Redis 连接错误:', err.message);
});

// 任务队列
export const taskQueue = new Queue('task-execution', { connection: redisConnection as any });

// 代码生成任务执行器
class CodeGenerationExecutor implements TaskExecutor {
  async execute(task: any, projectId: string, updateProgress: (progress: number, log: string) => void, signal?: AbortSignal): Promise<any> {
    updateProgress(10, '🤖 AI 正在分析需求并生成代码...');

    if (signal?.aborted) throw new Error('任务已取消');

    // 真正调用 AI 大模型生成代码
    const generatedFiles = await CodeGenerationService.generateCode(task.title, task.description || '');

    if (!generatedFiles || generatedFiles.length === 0) {
      throw new Error('AI 代码生成返回为空');
    }

    if (signal?.aborted) throw new Error('任务已取消');

    updateProgress(50, `📝 生成 ${generatedFiles.length} 个文件，正在写入...`);

    // 转换格式并写入文件系统
    const files = generatedFiles.map(f => ({
      path: f.filename,
      content: f.code
    }));
    await ProjectFileService.writeFiles(projectId, files);

    if (signal?.aborted) throw new Error('任务已取消');

    updateProgress(80, '✅ 代码写入完成，正在保存到数据库...');

    // 更新数据库中的代码文件记录
    for (const file of generatedFiles) {
      await prisma.codeFile.create({
        data: {
          projectId: projectId,
          filename: file.filename,
          language: file.language || this.detectLanguage(file.filename),
          code: file.code,
          description: file.description || `Generated for task: ${task.title}`,
        }
      });
    }

    updateProgress(100, `🎉 AI 代码生成任务完成！共 ${generatedFiles.length} 个文件`);
    return { files: generatedFiles.map(f => f.filename) };
  }

  private detectLanguage(filePath: string): string {
    if (filePath.endsWith('.tsx') || filePath.endsWith('.ts')) return 'typescript';
    if (filePath.endsWith('.jsx') || filePath.endsWith('.js')) return 'javascript';
    if (filePath.endsWith('.css')) return 'css';
    if (filePath.endsWith('.html')) return 'html';
    return 'javascript';
  }
}

// 依赖安装任务执行器
class DependencyInstallExecutor implements TaskExecutor {
  async execute(task: any, projectId: string, updateProgress: (progress: number, log: string) => void, signal?: AbortSignal): Promise<any> {
    updateProgress(10, '📦 开始安装项目依赖...');

    const result = await ProjectFileService.installDependencies(projectId);

    if (result.success) {
      updateProgress(100, '✅ 依赖安装完成！');
      return { output: result.output };
    } else {
      throw new Error(result.output);
    }
  }
}

// 构建任务执行器
class BuildExecutor implements TaskExecutor {
  async execute(task: any, projectId: string, updateProgress: (progress: number, log: string) => void, signal?: AbortSignal): Promise<any> {
    updateProgress(10, '🔨 开始构建项目...');

    const result = await ProjectFileService.buildProject(projectId);

    if (result.success) {
      updateProgress(100, '✅ 项目构建完成！');
      return { output: result.output };
    } else {
      throw new Error(result.output);
    }
  }
}

// 部署任务执行器
class DeployExecutor implements TaskExecutor {
  async execute(task: any, projectId: string, updateProgress: (progress: number, log: string) => void, signal?: AbortSignal): Promise<any> {
    updateProgress(10, '🚀 开始部署项目...');

    const deployment = await DeploymentService.deployProject(projectId);

    updateProgress(100, `✅ 部署完成！访问地址: ${deployment.url}`);

    return {
      url: deployment.url,
      deploymentId: deployment.deploymentId
    };
  }
}

// 任务执行引擎主类
export class TaskExecutionEngine {
  private static executors: Map<string, TaskExecutor> = new Map();
  private static abortControllers: Map<string, AbortController> = new Map();
  private static worker?: Worker;
  private static ioInstance: any;

  // 初始化执行器和 Worker
  static init() {
    this.executors.set('code-generation', new CodeGenerationExecutor());
    this.executors.set('dependency-install', new DependencyInstallExecutor());
    this.executors.set('build', new BuildExecutor());
    this.executors.set('deploy', new DeployExecutor());

    // 启动 BullMQ Worker，限制并发数为 3
    this.worker = new Worker('task-execution', async (job: Job) => {
      const { task, projectId } = job.data;
      await this.runTask(task, projectId, async (state) => {
        await job.updateProgress({ progress: state.progress, logs: state.logs, status: state.status });
        await this.persistState(state);
        this.broadcastState(projectId, state);
      });
    }, { connection: redisConnection as any, concurrency: 3 });

    this.worker.on('failed', (job, err) => {
      logger.error(`任务 ${job?.id} 执行失败:`, (err as Error).message);
    });

    // 死任务检测：每 5 分钟扫描一次卡死的任务
    setInterval(() => this.detectDeadTasks(), 5 * 60 * 1000);

    logger.info('任务执行引擎已初始化，Worker 并发数: 3');
  }

  // 投递任务到队列
  static async enqueueTask(task: any, projectId: string): Promise<string> {
    const execution = await prisma.taskExecution.create({
      data: {
        taskId: task.id,
        projectId,
        type: this.detectTaskType(task),
        status: 'queued',
        progress: 0,
        logs: JSON.stringify([`[${new Date().toLocaleTimeString()}] ⏳ 任务已加入队列，等待执行...`]),
      }
    });

    const job = await taskQueue.add('execute', { task, projectId }, {
      jobId: execution.id,
      attempts: 2,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 50,
      removeOnFail: 20
    });

    logger.info(`任务已加入队列: ${task.id}, Job ID: ${job.id}`);
    return execution.id;
  }

  // 直接执行任务（同步模式，用于不需要队列的场景）
  static async executeTask(
    task: any,
    projectId: string,
    onProgress?: (state: TaskExecutionState) => void
  ): Promise<TaskExecutionState> {
    return this.runTask(task, projectId, async (state) => {
      await this.persistState(state);
      this.broadcastState(projectId, state);
      onProgress?.(state);
    });
  }

  // 内部运行任务
  private static async runTask(
    task: any,
    projectId: string,
    onStateChange: (state: TaskExecutionState) => Promise<void>
  ): Promise<TaskExecutionState> {
    const state: TaskExecutionState = {
      taskId: task.id,
      status: 'running',
      progress: 0,
      logs: []
    };

    const abortController = new AbortController();
    this.abortControllers.set(task.id, abortController);

    const updateProgress = async (progress: number, log: string) => {
      state.progress = progress;
      state.logs.push(`[${new Date().toLocaleTimeString()}] ${log}`);
      await onStateChange(state);
    };

    try {
      await updateProgress(0, '🚀 开始执行任务...');

      // 确定任务类型
      const taskType = this.detectTaskType(task);
      const executor = this.executors.get(taskType);

      if (!executor) {
        throw new Error(`未知的任务类型: ${taskType}`);
      }

      // 执行任务
      const result = await executor.execute(task, projectId, updateProgress, abortController.signal);

      if (abortController.signal.aborted) {
        throw new Error('任务已取消');
      }

      state.status = 'completed';
      state.result = result;
      state.logs.push(`[${new Date().toLocaleTimeString()}] ✅ 任务执行成功！`);

    } catch (error: any) {
      if (error.message === '任务已取消') {
        state.status = 'cancelled';
      } else {
        state.status = 'failed';
      }
      state.error = error.message;
      state.logs.push(`[${new Date().toLocaleTimeString()}] ❌ 任务执行失败: ${error.message}`);
    } finally {
      this.abortControllers.delete(task.id);
    }

    await onStateChange(state);
    return state;
  }

  // 取消任务
  static async cancelTask(taskId: string): Promise<boolean> {
    const controller = this.abortControllers.get(taskId);
    if (controller) {
      controller.abort();
      logger.info(`任务已取消: ${taskId}`);
      return true;
    }
    // 如果任务还在队列中，尝试从 BullMQ 移除
    const jobs = await taskQueue.getJobs(['waiting', 'delayed']);
    const targetJob = jobs.find(j => j.data.task?.id === taskId);
    if (targetJob) {
      await targetJob.remove();
      logger.info(`队列中的任务已移除: ${taskId}`);
      return true;
    }
    return false;
  }

  // 死任务检测
  private static async detectDeadTasks() {
    try {
      const deadTasks = await prisma.taskExecution.findMany({
        where: {
          status: 'running',
          updatedAt: { lt: new Date(Date.now() - 30 * 60 * 1000) } // 30 分钟未更新
        }
      });

      for (const task of deadTasks) {
        logger.warn(`检测到死任务，标记为超时: ${task.taskId}`);
        await prisma.taskExecution.update({
          where: { id: task.id },
          data: {
            status: 'timeout',
            error: '任务执行超时（超过30分钟无响应）',
            completedAt: new Date()
          }
        });
      }
    } catch (err) {
      logger.error('死任务检测失败:', err);
    }
  }

  // 持久化状态到数据库
  private static async persistState(state: TaskExecutionState): Promise<void> {
    try {
      await prisma.taskExecution.updateMany({
        where: {
          taskId: state.taskId,
          status: { notIn: ['completed', 'failed', 'cancelled', 'timeout'] }
        },
        data: {
          status: state.status,
          progress: state.progress,
          logs: JSON.stringify(state.logs),
          result: state.result ? JSON.stringify(state.result) : undefined,
          error: state.error,
          startedAt: state.status === 'running' && !state.logs.some(l => l.includes('开始执行')) ? undefined : undefined,
          completedAt: state.status === 'completed' ? new Date() : undefined,
          cancelledAt: state.status === 'cancelled' ? new Date() : undefined,
        }
      });
    } catch (err) {
      logger.error('持久化任务状态失败:', err);
    }
  }

  // 注入 Socket.IO 实例
  static setSocketIO(io: any) {
    this.ioInstance = io;
  }

  private static broadcastState(projectId: string, state: TaskExecutionState) {
    if (this.ioInstance) {
      this.ioInstance.to(`project:${projectId}`).emit('task:progress', {
        ...state,
        logs: state.logs.slice(-20) // 只广播最近 20 条日志，避免消息过大
      });
    }
  }

  // 获取任务执行记录
  static async getExecutionHistory(taskId: string) {
    return prisma.taskExecution.findMany({
      where: { taskId },
      orderBy: { createdAt: 'desc' }
    });
  }

  // 根据任务标题和内容检测任务类型
  private static detectTaskType(task: any): string {
    const title = task.title.toLowerCase();
    const description = (task.description || '').toLowerCase();
    const text = title + ' ' + description;

    if (text.includes('依赖') || text.includes('install') || text.includes('npm')) {
      return 'dependency-install';
    }

    if (text.includes('构建') || text.includes('build') || text.includes('打包')) {
      return 'build';
    }

    if (text.includes('部署') || text.includes('deploy') || text.includes('发布') || text.includes('上线')) {
      return 'deploy';
    }

    // 默认是代码生成任务
    return 'code-generation';
  }
}
