import { Router } from 'express';
import { ProjectFileService } from '../services/projectFileService';
import { TaskExecutionEngine } from '../services/taskExecutionEngine';
import { DeploymentService } from '../services/deploymentService';
import { prisma } from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

// 获取项目列表
router.get(
  '/',
  asyncHandler(async (req, res) => {
    // 从数据库获取项目列表（这里简化处理，实际应该从projects表查询）
    // 由于当前没有projects表，返回空数组
    res.json({
      status: 'success',
      data: []
    });
  })
);

// 初始化项目
router.post(
  '/initialize',
  asyncHandler(async (req, res) => {
    const { projectId, projectName, type = 'react' } = req.body;
    
    if (!projectId || !projectName) {
      throw new AppError('项目ID和名称不能为空', 400);
    }
    
    // 初始化 React 项目结构
    await ProjectFileService.initReactProject(projectId, projectName);
    
    // 创建 App.jsx 入口文件
    const appJsx = `import React from 'react'
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import './App.css'

// 页面组件
function Home() {
  return (
    <div className="home">
      <h1>欢迎来到 ${projectName}</h1>
      <p>项目初始化成功！</p>
    </div>
  )
}

function About() {
  return (
    <div className="about">
      <h1>关于我们</h1>
      <p>这是 ${projectName} 的介绍页面</p>
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <div className="app">
        <nav className="navbar">
          <Link to="/" className="nav-link">首页</Link>
          <Link to="/about" className="nav-link">关于</Link>
        </nav>
        
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}

export default App`;
    
    await ProjectFileService.writeFile(projectId, 'src/App.jsx', appJsx);
    
    // 创建 App.css
    const appCss = `.app {
  min-height: 100vh;
}

.navbar {
  background: #333;
  padding: 1rem 2rem;
  display: flex;
  gap: 2rem;
}

.nav-link {
  color: white;
  text-decoration: none;
  font-weight: 500;
}

.nav-link:hover {
  color: #61dafb;
}

.main-content {
  padding: 2rem;
  max-width: 1200px;
  margin: 0 auto;
}

.home, .about {
  text-align: center;
  padding: 3rem 0;
}

h1 {
  color: #333;
  margin-bottom: 1rem;
}

p {
  color: #666;
  font-size: 1.1rem;
}`;
    
    await ProjectFileService.writeFile(projectId, 'src/App.css', appCss);
    
    res.json({
      status: 'success',
      message: '项目初始化成功',
      data: {
        projectId,
        projectName,
        type
      }
    });
  })
);

// 获取项目文件列表
router.get(
  '/:projectId/files',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    
    const files = await ProjectFileService.getProjectFiles(projectId);
    
    res.json({
      status: 'success',
      data: files
    });
  })
);

// 获取文件内容
router.get(
  '/:projectId/files/*',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const filePath = req.params[0];
    
    const content = await ProjectFileService.readFile(projectId, filePath);
    
    res.json({
      status: 'success',
      data: {
        path: filePath,
        content
      }
    });
  })
);

// 写入文件
router.post(
  '/:projectId/files',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const { path: filePath, content } = req.body;
    
    if (!filePath || !content) {
      throw new AppError('文件路径和内容不能为空', 400);
    }
    
    await ProjectFileService.writeFile(projectId, filePath, content);
    
    res.json({
      status: 'success',
      message: '文件写入成功',
      data: { path: filePath }
    });
  })
);

// 安装依赖
router.post(
  '/:projectId/install',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    
    const result = await ProjectFileService.installDependencies(projectId);
    
    res.json({
      status: result.success ? 'success' : 'error',
      message: result.success ? '依赖安装成功' : '依赖安装失败',
      data: {
        output: result.output
      }
    });
  })
);

// 构建项目
router.post(
  '/:projectId/build',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    
    const result = await ProjectFileService.buildProject(projectId);
    
    res.json({
      status: result.success ? 'success' : 'error',
      message: result.success ? '项目构建成功' : '项目构建失败',
      data: {
        output: result.output
      }
    });
  })
);

// 部署项目
router.post(
  '/:projectId/deploy',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    
    const deployment = await DeploymentService.deployProject(projectId);
    
    res.json({
      status: 'success',
      message: '项目部署成功',
      data: deployment
    });
  })
);

// 获取部署信息
router.get(
  '/:projectId/deployment',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    
    const deployment = await DeploymentService.getDeploymentByProjectId(projectId);

    if (!deployment) {
      throw new AppError('项目尚未部署', 404);
    }

    res.json({
      status: 'success',
      data: {
        deploymentId: deployment.id,
        url: deployment.url,
        port: deployment.port,
        status: deployment.status,
        version: deployment.version,
        createdAt: deployment.createdAt
      }
    });
  })
);

// 回滚部署
router.post(
  '/:projectId/rollback',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const { environment = 'dev' } = req.body;

    const result = await DeploymentService.rollback(projectId, environment);

    res.json({
      status: 'success',
      message: '回滚成功',
      data: result
    });
  })
);

// 停止部署
router.delete(
  '/:projectId/deployment',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;

    const deployment = await DeploymentService.getDeploymentByProjectId(projectId);

    if (!deployment) {
      throw new AppError('项目尚未部署', 404);
    }

    await DeploymentService.stopDeployment(deployment.id);

    res.json({
      status: 'success',
      message: '部署已停止'
    });
  })
);

// 执行任务
router.post(
  '/:projectId/tasks/:taskId/execute',
  asyncHandler(async (req, res) => {
    const { projectId, taskId } = req.params;
    
    // 获取任务信息
    const task = await prisma.task.findUnique({
      where: { id: taskId }
    });
    
    if (!task) {
      throw new AppError('任务不存在', 404);
    }
    
    // 更新任务状态为进行中
    await prisma.task.update({
      where: { id: taskId },
      data: { 
        status: 'IN_PROGRESS',
        startDate: new Date()
      }
    });
    
    // 执行任务（异步）
    TaskExecutionEngine.executeTask(task, projectId, async (state) => {
      console.log(`[Task ${taskId}] 进度: ${state.progress}%, 状态: ${state.status}`);
      
      // 可以在这里通过 WebSocket 推送进度给前端
      // 暂时先更新数据库
      if (state.status === 'completed' || state.status === 'failed') {
        await prisma.task.update({
          where: { id: taskId },
          data: {
            status: state.status === 'completed' ? 'DONE' : 'FAILED',
            completedAt: state.status === 'completed' ? new Date() : null
          }
        });
        
        // 保存执行日志
        await prisma.taskExecutionLog.create({
          data: {
            taskId: taskId,
            logs: state.logs.join('\n'),
            result: state.result ? JSON.stringify(state.result) : null,
            error: state.error || null,
            status: state.status
          }
        });
      }
    });
    
    res.json({
      status: 'success',
      message: '任务开始执行',
      data: {
        taskId,
        projectId
      }
    });
  })
);

// 获取任务执行日志
router.get(
  '/:projectId/tasks/:taskId/logs',
  asyncHandler(async (req, res) => {
    const { taskId } = req.params;
    
    const logs = await prisma.taskExecutionLog.findMany({
      where: { taskId },
      orderBy: { createdAt: 'desc' }
    });
    
    res.json({
      status: 'success',
      data: logs
    });
  })
);

export default router;
