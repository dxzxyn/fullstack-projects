import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { CodeGenerationNestService, GeneratedCodeFile } from './code-generation.service';

interface CodeGenJobData {
  taskTitle: string;
  taskDescription: string;
  userId?: string;
}

@Processor('ai-code-generation', {
  concurrency: 2,
})
export class CodeProcessor extends WorkerHost {
  private readonly logger = new Logger(CodeProcessor.name);

  constructor(private codeGenerationService: CodeGenerationNestService) {
    super();
  }

  async process(job: Job<CodeGenJobData>): Promise<{ files: GeneratedCodeFile[] }> {
    const { taskTitle, taskDescription } = job.data;

    await job.updateProgress({
      stage: 'generating',
      message: 'AI 正在分析需求并生成代码...',
      progress: 10,
    });

    const generatedFiles = await this.codeGenerationService.generateCode(
      taskTitle,
      taskDescription || '',
    );

    if (!generatedFiles || generatedFiles.length === 0) {
      throw new Error('AI 代码生成返回为空');
    }

    await job.updateProgress({
      stage: 'completed',
      message: `✅ AI 代码生成完成！共 ${generatedFiles.length} 个文件`,
      progress: 100,
    });

    return { files: generatedFiles };
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.log(`AI 代码生成任务 ${job.id} 完成`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, err: Error) {
    this.logger.error(`AI 代码生成任务 ${job?.id} 失败:`, err.message);
  }
}
