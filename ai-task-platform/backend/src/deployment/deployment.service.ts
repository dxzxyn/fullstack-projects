import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

interface DeployFile {
  filename: string;
  code: string;
}

interface CreateDeploymentDto {
  name: string;
  description?: string;
  files: DeployFile[];
}

@Injectable()
export class DeploymentService {
  private readonly logger = new Logger(DeploymentService.name);
  private readonly deployDir: string;

  constructor(private prisma: PrismaService) {
    // 部署目录：backend/public/deployments/
    this.deployDir = path.join(process.cwd(), 'public', 'deployments');
    this.ensureDeployDir();
  }

  private ensureDeployDir() {
    if (!fs.existsSync(this.deployDir)) {
      fs.mkdirSync(this.deployDir, { recursive: true });
      this.logger.log(`创建部署目录: ${this.deployDir}`);
    }
  }

  async createDeployment(userId: string, dto: CreateDeploymentDto) {
    const deploymentId = randomUUID();
    const targetDir = path.join(this.deployDir, deploymentId);

    // 创建部署目录
    fs.mkdirSync(targetDir, { recursive: true });

    // 写入所有文件
    for (const file of dto.files) {
      const filePath = path.join(targetDir, file.filename);
      // 确保子目录存在
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(filePath, file.code, 'utf-8');
    }

    // 保存到数据库
    const deployment = await (this.prisma as any).deployment.create({
      data: {
        id: deploymentId,
        name: dto.name,
        description: dto.description || '',
        userId,
        url: `/deployments/${deploymentId}/index.html`,
        status: 'active',
      },
    });

    this.logger.log(`用户 ${userId} 部署了项目: ${deploymentId}`);

    return {
      id: deployment.id,
      name: deployment.name,
      url: deployment.url,
      status: deployment.status,
      createdAt: deployment.createdAt,
    };
  }

  async getDeployment(userId: string, deploymentId: string) {
    const deployment = await (this.prisma as any).deployment.findUnique({
      where: { id: deploymentId },
    });

    if (!deployment) {
      throw new NotFoundException('部署不存在');
    }

    if (deployment.userId !== userId) {
      throw new NotFoundException('无权访问此部署');
    }

    return deployment;
  }

  async getUserDeployments(userId: string) {
    return (this.prisma as any).deployment.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        description: true,
        url: true,
        status: true,
        createdAt: true,
      },
    });
  }

  async deleteDeployment(userId: string, deploymentId: string) {
    const deployment = await (this.prisma as any).deployment.findUnique({
      where: { id: deploymentId },
    });

    if (!deployment) {
      throw new NotFoundException('部署不存在');
    }

    if (deployment.userId !== userId) {
      throw new NotFoundException('无权删除此部署');
    }

    // 删除文件
    const targetDir = path.join(this.deployDir, deploymentId);
    if (fs.existsSync(targetDir)) {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }

    // 删除数据库记录
    await (this.prisma as any).deployment.delete({
      where: { id: deploymentId },
    });

    return { success: true };
  }
}
