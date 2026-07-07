import { promisify } from 'util';
import path from 'path';
import fs from 'fs/promises';
import Docker from 'dockerode';
import { prisma } from '../config/database';
import { logger } from '../utils/logger';

const execAsync = promisify(require('child_process').exec);
const docker = new Docker();

// 部署服务 - Docker 容器化部署
export class DeploymentService {
  private static PROJECTS_ROOT = path.join(process.cwd(), '..', 'generated-projects');
  private static SNAPSHOTS_ROOT = path.join(process.cwd(), '..', 'deploy-snapshots');

  // 检测项目类型
  static async detectProjectType(projectPath: string): Promise<'static' | 'node-service'> {
    const packageJsonPath = path.join(projectPath, 'package.json');
    try {
      const content = await fs.readFile(packageJsonPath, 'utf-8');
      const pkg = JSON.parse(content);
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };

      if (deps['express'] || deps['@nestjs/core'] || deps['fastify'] || deps['koa'] || deps['http-server']) {
        return 'node-service';
      }

      if (deps['react'] || deps['vue'] || deps['angular'] || deps['next'] || deps['vite']) {
        return 'static';
      }

      // 没有识别到框架依赖，默认作为静态项目部署
      return 'static';
    } catch {
      return 'static';
    }
  }

  // 部署项目
  static async deployProject(projectId: string, environment: 'dev' | 'prod' = 'dev'): Promise<{ deploymentId: string; url: string; port?: number }> {
    const projectPath = path.join(this.PROJECTS_ROOT, projectId);

    try {
      await fs.access(projectPath);
    } catch {
      throw new Error(`项目不存在: ${projectId}`);
    }

    // 停止该环境下正在运行的旧部署
    const existing = await prisma.deployment.findFirst({
      where: { projectId, environment, status: 'running' },
      orderBy: { version: 'desc' }
    });

    if (existing) {
      await this.stopDeployment(existing.id);
    }

    const projectType = await this.detectProjectType(projectPath);
    const version = await this.getNextVersion(projectId, environment);

    // 保存代码快照用于回滚
    const snapshotPath = path.join(this.SNAPSHOTS_ROOT, projectId, `v${version}`);
    await fs.mkdir(snapshotPath, { recursive: true });
    await fs.cp(projectPath, snapshotPath, { recursive: true, force: true });

    try {
      if (projectType === 'static') {
        return await this.deployStatic(projectId, projectPath, environment, version, snapshotPath);
      } else {
        return await this.deployNodeService(projectId, projectPath, environment, version, snapshotPath);
      }
    } catch (error: any) {
      await prisma.deployment.create({
        data: {
          projectId,
          environment,
          status: 'error',
          version,
          snapshotPath,
          error: error.message,
          url: ''
        }
      });
      throw error;
    }
  }

  // 部署前端静态项目
  private static async deployStatic(
    projectId: string,
    projectPath: string,
    environment: string,
    version: number,
    snapshotPath: string
  ): Promise<{ deploymentId: string; url: string }> {
    const distPath = path.join(projectPath, 'dist');
    let buildOutput = '无需构建（纯静态文件）';

    // 检查是否有 package.json 且包含 build 脚本，有则构建，无则直接复制
    const packageJsonPath = path.join(projectPath, 'package.json');
    let hasBuildScript = false;
    try {
      const pkgContent = await fs.readFile(packageJsonPath, 'utf-8');
      const pkg = JSON.parse(pkgContent);
      if (pkg.scripts && pkg.scripts.build) {
        hasBuildScript = true;
      }
    } catch { /* 无 package.json 或解析失败 */ }

    if (hasBuildScript) {
      const buildResult = await this.buildProject(projectPath);
      if (!buildResult.success) {
        throw new Error(`构建失败: ${buildResult.output}`);
      }
      buildOutput = buildResult.output;

      try {
        await fs.access(distPath);
      } catch {
        const buildPath = path.join(projectPath, 'build');
        try {
          await fs.access(buildPath);
          await fs.rename(buildPath, distPath);
        } catch {
          throw new Error('构建后未找到 dist 或 build 目录');
        }
      }
    } else {
      // 纯静态文件（HTML/CSS/JS），直接复制到 dist（排除 dist 自身避免循环）
      await fs.mkdir(distPath, { recursive: true });
      const entries = await fs.readdir(projectPath, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name === 'dist') continue;
        const src = path.join(projectPath, entry.name);
        const dest = path.join(distPath, entry.name);
        await fs.cp(src, dest, { recursive: true, force: true });
      }
    }

    const containerName = `ai-platform-${projectId}-${environment}`;

    try {
      const oldContainer = docker.getContainer(containerName);
      await oldContainer.stop({ t: 5 });
      await oldContainer.remove({ force: true });
    } catch { /* 可能不存在 */ }

    const container = await docker.createContainer({
      Image: 'nginx:alpine',
      name: containerName,
      ExposedPorts: { '80/tcp': {} },
      HostConfig: {
        Binds: [`${distPath}:/usr/share/nginx/html:ro`],
        RestartPolicy: { Name: 'unless-stopped' },
        PortBindings: { '80/tcp': [{ HostPort: '0' }] }
      }
    });

    await container.start();

    const containerInfo = await container.inspect();
    const hostPort = containerInfo.NetworkSettings.Ports['80/tcp']?.[0]?.HostPort;
    if (!hostPort) {
      throw new Error('容器端口映射失败');
    }

    const url = `http://localhost:${hostPort}`;

    const deployment = await prisma.deployment.create({
      data: {
        projectId,
        environment,
        containerId: container.id,
        port: parseInt(hostPort),
        url,
        status: 'running',
        version,
        snapshotPath,
        buildOutput
      }
    });

    logger.info(`静态项目部署成功: ${projectId} -> ${url}`);
    return { deploymentId: deployment.id, url };
  }

  // 部署 Node.js 服务
  private static async deployNodeService(
    projectId: string,
    projectPath: string,
    environment: string,
    version: number,
    snapshotPath: string
  ): Promise<{ deploymentId: string; url: string; port: number }> {
    const buildResult = await this.buildProject(projectPath);
    if (!buildResult.success) {
      throw new Error(`构建失败: ${buildResult.output}`);
    }

    const containerName = `ai-platform-${projectId}-${environment}`;

    try {
      const oldContainer = docker.getContainer(containerName);
      await oldContainer.stop({ t: 5 });
      await oldContainer.remove({ force: true });
    } catch { /* 可能不存在 */ }

    const packageJsonPath = path.join(projectPath, 'package.json');
    const pkg = JSON.parse(await fs.readFile(packageJsonPath, 'utf-8'));
    const startCmd = pkg.scripts?.start ? ['npm', 'start'] : ['node', 'dist/main.js'];

    const container = await docker.createContainer({
      Image: 'node:18-alpine',
      name: containerName,
      Cmd: startCmd,
      WorkingDir: '/app',
      ExposedPorts: { '3000/tcp': {} },
      HostConfig: {
        Binds: [`${projectPath}:/app:ro`],
        RestartPolicy: { Name: 'unless-stopped' },
        PortBindings: { '3000/tcp': [{ HostPort: '0' }] }
      }
    });

    await container.start();

    const containerInfo = await container.inspect();
    const hostPort = containerInfo.NetworkSettings.Ports['3000/tcp']?.[0]?.HostPort;
    if (!hostPort) {
      throw new Error('容器端口映射失败');
    }

    const url = `http://localhost:${hostPort}`;

    try {
      await this.waitForServer(parseInt(hostPort), 30000);
    } catch {
      logger.warn(`服务启动探测超时: ${projectId}, 但仍会继续`);
    }

    const deployment = await prisma.deployment.create({
      data: {
        projectId,
        environment,
        containerId: container.id,
        port: parseInt(hostPort),
        url,
        status: 'running',
        version,
        snapshotPath,
        buildOutput: buildResult.output
      }
    });

    logger.info(`Node 服务部署成功: ${projectId} -> ${url}`);
    return { deploymentId: deployment.id, url, port: parseInt(hostPort) };
  }

  // 构建项目
  private static async buildProject(projectPath: string): Promise<{ success: boolean; output: string }> {
    try {
      const { stdout, stderr } = await execAsync('npm run build', {
        cwd: projectPath,
        timeout: 300000
      });
      return { success: true, output: stdout + (stderr ? '\n' + stderr : '') };
    } catch (error: any) {
      return { success: false, output: (error.stdout || '') + '\n' + (error.stderr || '') + '\n' + error.message };
    }
  }

  // 获取下一个版本号
  private static async getNextVersion(projectId: string, environment: string): Promise<number> {
    const last = await prisma.deployment.findFirst({
      where: { projectId, environment },
      orderBy: { version: 'desc' }
    });
    return (last?.version || 0) + 1;
  }

  // 停止部署
  static async stopDeployment(deploymentId: string): Promise<void> {
    const deployment = await prisma.deployment.findUnique({ where: { id: deploymentId } });
    if (!deployment) throw new Error('部署不存在');

    if (deployment.containerId) {
      try {
        const container = docker.getContainer(deployment.containerId);
        await container.stop({ t: 10 });
        await container.remove({ force: true });
      } catch (err: any) {
        logger.warn(`停止容器失败: ${err.message}`);
      }
    }

    await prisma.deployment.update({
      where: { id: deploymentId },
      data: { status: 'stopped', stoppedAt: new Date() }
    });

    logger.info(`部署已停止: ${deploymentId}`);
  }

  // 回滚到上一个版本
  static async rollback(projectId: string, environment: string = 'dev'): Promise<{ deploymentId: string; url: string }> {
    const current = await prisma.deployment.findFirst({
      where: { projectId, environment, status: 'running' },
      orderBy: { version: 'desc' }
    });

    if (!current) throw new Error('没有正在运行的部署');

    const previous = await prisma.deployment.findFirst({
      where: { projectId, environment, version: { lt: current.version } },
      orderBy: { version: 'desc' }
    });

    if (!previous || !previous.snapshotPath) throw new Error('没有上一个版本可回滚');

    await this.stopDeployment(current.id);

    const projectPath = path.join(this.PROJECTS_ROOT, projectId);
    await fs.rm(projectPath, { recursive: true, force: true });
    await fs.cp(previous.snapshotPath, projectPath, { recursive: true });

    const result = await this.deployProject(projectId, environment as 'dev' | 'prod');

    await prisma.deployment.update({
      where: { id: result.deploymentId },
      data: { previousId: current.id }
    });

    logger.info(`回滚成功: ${projectId} -> ${result.url}`);
    return result;
  }

  // 健康检查
  static async healthCheck(projectId: string): Promise<boolean> {
    const deployment = await prisma.deployment.findFirst({
      where: { projectId, status: 'running' },
      orderBy: { version: 'desc' }
    });

    if (!deployment || !deployment.url) return false;

    try {
      await fetch(deployment.url, { signal: AbortSignal.timeout(5000) });
      await prisma.deployment.update({
        where: { id: deployment.id },
        data: { healthCheckAt: new Date() }
      });
      return true;
    } catch {
      return false;
    }
  }

  // 获取部署信息
  static async getDeployment(deploymentId: string) {
    return prisma.deployment.findUnique({ where: { id: deploymentId } });
  }

  static async getDeploymentByProjectId(projectId: string) {
    return prisma.deployment.findFirst({
      where: { projectId, status: 'running' },
      orderBy: { version: 'desc' }
    });
  }

  static async getAllDeployments() {
    return prisma.deployment.findMany({
      orderBy: { createdAt: 'desc' }
    });
  }

  // 清理所有部署（服务器关闭时）
  static async cleanup(): Promise<void> {
    logger.info('清理所有部署容器...');
    const runningDeployments = await prisma.deployment.findMany({
      where: { status: 'running' }
    });

    for (const deployment of runningDeployments) {
      try {
        await this.stopDeployment(deployment.id);
      } catch (error: any) {
        logger.error(`停止部署 ${deployment.id} 失败:`, error.message);
      }
    }
  }

  // 等待服务器启动
  private static async waitForServer(port: number, timeout: number): Promise<void> {
    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
      try {
        const response = await fetch(`http://localhost:${port}`, {
          method: 'HEAD',
          signal: AbortSignal.timeout(1000)
        });
        if (response.ok || response.status === 404) {
          return;
        }
      } catch {
        // 继续等待
      }
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    throw new Error(`服务器启动超时 (${timeout}ms)`);
  }
}

// 进程退出时清理部署
process.on('exit', () => {
  DeploymentService.cleanup();
});

process.on('SIGINT', () => {
  DeploymentService.cleanup().then(() => process.exit(0));
});

process.on('SIGTERM', () => {
  DeploymentService.cleanup().then(() => process.exit(0));
});
