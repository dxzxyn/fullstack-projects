import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { CodeController } from './code.controller';
import { CodeService } from './code.service';
import { CodeGenerationNestService } from './code-generation.service';
import { CodeProcessor } from './code.processor';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'ai-code-generation',
    }),
  ],
  controllers: [CodeController],
  providers: [CodeService, CodeGenerationNestService, CodeProcessor],
})
export class CodeModule {}
