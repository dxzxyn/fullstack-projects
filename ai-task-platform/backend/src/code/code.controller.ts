import { Controller, Get, Post, Delete, Body, Param, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CodeService } from './code.service';
import { JwtAuthGuard } from '../common/guards/jwt.guard';

interface GenerateCodeDto {
  title: string;
  description?: string;
}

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

@ApiTags('Code Generation')
@Controller('code')
export class CodeController {
  constructor(private codeService: CodeService) {}

  @Get()
  health() {
    return { status: 'ok' };
  }

  @Post('generate')
  @ApiOperation({ summary: '提交代码生成任务' })
  async generateCode(@Body() dto: GenerateCodeDto, @Req() req) {
    // 如果用户已登录，传递 userId
    const userId = req.user?.userId;
    const taskId = await this.codeService.enqueueCodeGeneration(
      dto.title,
      dto.description || '',
      userId,
    );
    return { taskId };
  }

  @Get('status/:taskId')
  @ApiOperation({ summary: '查询代码生成任务状态' })
  async getStatus(@Param('taskId') taskId: string) {
    return this.codeService.getCodeGenerationStatus(taskId);
  }

  @Post('projects')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '保存代码项目' })
  async saveProject(@Body() dto: SaveProjectDto, @Req() req) {
    return this.codeService.saveProject(req.user.userId, dto);
  }

  @Get('projects')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取我的代码项目列表' })
  async getMyProjects(@Req() req) {
    return this.codeService.getUserProjects(req.user.userId);
  }

  @Get('projects/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取代码项目详情' })
  async getProjectDetail(@Param('id') id: string, @Req() req) {
    return this.codeService.getProjectDetail(req.user.userId, id);
  }

  @Delete('projects/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '删除代码项目' })
  async deleteProject(@Param('id') id: string, @Req() req) {
    return this.codeService.deleteProject(req.user.userId, id);
  }
}
