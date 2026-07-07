import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';

interface SaveProjectDto {
  name: string;
  description?: string;
  language?: string;
  files: Array<{
    filename: string;
    language: string;
    code: string;
    description?: string;
  }>;
}

@Injectable()
export class CodeService {
  private readonly logger = new Logger(CodeService.name);

  constructor(
    private prisma: PrismaService,
    @InjectQueue('ai-code-generation') private codeGenQueue: Queue,
  ) {}

  async enqueueCodeGeneration(
    taskTitle: string,
    taskDescription: string,
    userId?: string,
  ): Promise<string> {
    const job = await this.codeGenQueue.add(
      'generate',
      { taskTitle, taskDescription, userId: userId || 'guest' },
      {
        attempts: 2,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    );

    this.logger.log(`AI 代码生成任务已加入队列: ${job.id}, 标题: ${taskTitle}`);
    return job.id as string;
  }

  async getCodeGenerationStatus(jobId: string) {
    const job = await this.codeGenQueue.getJob(jobId);
    if (!job) {
      return {
        status: 'failed',
        progress: { stage: 'error', message: '任务不存在', progress: 0 },
        result: null,
        error: '任务不存在或已过期',
      };
    }

    const state = await job.getState();
    const progress = (job.progress as any) || {
      stage: 'queued',
      message: '等待执行...',
      progress: 0,
    };

    let status: string;
    switch (state) {
      case 'completed':
        status = 'completed';
        break;
      case 'failed':
        status = 'failed';
        break;
      case 'active':
        status = 'running';
        break;
      default:
        status = 'queued';
    }

    let result = null;
    if (status === 'completed' && job.returnvalue) {
      result = job.returnvalue;
    }

    return {
      status,
      progress,
      result,
      error: job.failedReason || null,
    };
  }

  // 保存代码项目
  async saveProject(userId: string, dto: SaveProjectDto) {
    const project = await this.prisma.codeProject.create({
      data: {
        name: dto.name,
        description: dto.description || '',
        language: dto.language || 'mixed',
        userId,
        files: {
          create: dto.files.map((f) => ({
            filename: f.filename,
            language: f.language,
            code: f.code,
            description: f.description || '',
          })),
        },
      },
      include: {
        files: true,
      },
    });

    this.logger.log(`用户 ${userId} 保存了代码项目: ${project.id}`);
    return project;
  }

  // 获取用户项目列表
  async getUserProjects(userId: string) {
    return this.prisma.codeProject.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        files: {
          select: {
            id: true,
            filename: true,
            language: true,
            description: true,
            createdAt: true,
          },
        },
      },
    });
  }

  // 获取项目详情
  async getProjectDetail(userId: string, projectId: string) {
    const project = await this.prisma.codeProject.findUnique({
      where: { id: projectId },
      include: {
        files: true,
      },
    });

    if (!project) {
      throw new NotFoundException('项目不存在');
    }

    if (project.userId !== userId) {
      throw new ForbiddenException('无权访问此项目');
    }

    return project;
  }

  // 删除项目
  async deleteProject(userId: string, projectId: string) {
    const project = await this.prisma.codeProject.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      throw new NotFoundException('项目不存在');
    }

    if (project.userId !== userId) {
      throw new ForbiddenException('无权删除此项目');
    }

    await this.prisma.codeProject.delete({
      where: { id: projectId },
    });

    return { success: true };
  }
}
