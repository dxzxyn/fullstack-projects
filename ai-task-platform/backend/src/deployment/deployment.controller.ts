import { Controller, Post, Get, Delete, Body, Param, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { DeploymentService } from './deployment.service';
import { JwtAuthGuard } from '../common/guards/jwt.guard';

interface CreateDeploymentDto {
  name: string;
  description?: string;
  files: Array<{
    filename: string;
    code: string;
  }>;
}

@ApiTags('Deployment')
@Controller('deployment')
export class DeploymentController {
  constructor(private deploymentService: DeploymentService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '一键部署项目' })
  async createDeployment(@Body() dto: CreateDeploymentDto, @Req() req) {
    return this.deploymentService.createDeployment(req.user.userId, dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取我的部署列表' })
  async getMyDeployments(@Req() req) {
    return this.deploymentService.getUserDeployments(req.user.userId);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取部署详情' })
  async getDeployment(@Param('id') id: string, @Req() req) {
    return this.deploymentService.getDeployment(req.user.userId, id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '删除部署' })
  async deleteDeployment(@Param('id') id: string, @Req() req) {
    return this.deploymentService.deleteDeployment(req.user.userId, id);
  }
}
