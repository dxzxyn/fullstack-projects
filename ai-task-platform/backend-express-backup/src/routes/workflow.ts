import { Router } from 'express';
import { realWorkflowEngine, TaskStatus } from '../services/realWorkflowEngine';
import { prisma } from '../config/database';
import { AppError, asyncHandler } from '../middleware/errorHandler';

const router = Router();

// 创建工作流定义
router.post(
  '/definitions',
  asyncHandler(async (req, res) => {
    const { name, description, nodes, globalConfig } = req.body;
    
    if (!name || !nodes || !Array.isArray(nodes)) {
      throw new AppError('工作流名称和节点不能为空', 400);
    }
    
    const workflow = await prisma.workflowDefinition.create({
      data: {
        name,
        description,
        nodes: JSON.stringify(nodes),
        globalConfig: JSON.stringify(globalConfig || {
          timeout: 3600,
          maxRetries: 3,
          notifyOnFailure: true,
          notifyOnSuccess: true
        })
      }
    });
    
    res.json({
      status: 'success',
      message: '工作流定义创建成功',
      data: workflow
    });
  })
);

// 获取工作流定义列表
router.get(
  '/definitions',
  asyncHandler(async (req, res) => {
    const workflows = await prisma.workflowDefinition.findMany({
      include: {
        _count: {
          select: { instances: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    
    res.json({
      status: 'success',
      data: workflows.map(wf => ({
        ...wf,
        nodes: JSON.parse(wf.nodes),
        globalConfig: JSON.parse(wf.globalConfig)
      }))
    });
  })
);

// 获取单个工作流定义
router.get(
  '/definitions/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    const workflow = await prisma.workflowDefinition.findUnique({
      where: { id },
      include: {
        instances: {
          orderBy: { createdAt: 'desc' },
          take: 10
        }
      }
    });
    
    if (!workflow) {
      throw new AppError('工作流定义不存在', 404);
    }
    
    res.json({
      status: 'success',
      data: {
        ...workflow,
        nodes: JSON.parse(workflow.nodes),
        globalConfig: JSON.parse(workflow.globalConfig)
      }
    });
  })
);

// 执行工作流
router.post(
  '/execute',
  asyncHandler(async (req, res) => {
    const { workflowId, projectId, context } = req.body;
    
    if (!workflowId || !projectId) {
      throw new AppError('工作流ID和项目ID不能为空', 400);
    }
    
    // 获取工作流定义
    const workflowDef = await prisma.workflowDefinition.findUnique({
      where: { id: workflowId }
    });
    
    if (!workflowDef) {
      throw new AppError('工作流定义不存在', 404);
    }
    
    // 创建工作流实例（使用新的真实工作流引擎）
    const instance = await realWorkflowEngine.createInstance(workflowId, projectId, context || {});
    
    // 异步执行工作流
    realWorkflowEngine.executeWorkflow(instance.id).catch(error => {
      console.error(`[Workflow] 执行失败:`, error);
    });
    
    res.json({
      status: 'success',
      message: '工作流开始执行',
      data: {
        instanceId: instance.id,
        status: instance.status
      }
    });
  })
);

// 获取工作流实例状态
router.get(
  '/instances/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    const instance = await prisma.workflowInstance.findUnique({
      where: { id },
      include: {
        workflow: {
          select: { name: true, description: true }
        }
      }
    });
    
    if (!instance) {
      throw new AppError('工作流实例不存在', 404);
    }
    
    res.json({
      status: 'success',
      data: {
        ...instance,
        context: JSON.parse(instance.context),
        nodeStates: JSON.parse(instance.nodeStates),
        logs: JSON.parse(instance.logs)
      }
    });
  })
);

// 获取工作流实例列表
router.get(
  '/instances',
  asyncHandler(async (req, res) => {
    const { projectId, status, limit = '20', offset = '0' } = req.query;
    
    const where: any = {};
    if (projectId) where.projectId = projectId;
    if (status) where.status = status;
    
    const instances = await prisma.workflowInstance.findMany({
      where,
      include: {
        workflow: {
          select: { name: true }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit as string),
      skip: parseInt(offset as string)
    });
    
    const total = await prisma.workflowInstance.count({ where });
    
    res.json({
      status: 'success',
      data: instances.map(inst => ({
        ...inst,
        context: JSON.parse(inst.context),
        nodeStates: JSON.parse(inst.nodeStates)
      })),
      pagination: {
        total,
        limit: parseInt(limit as string),
        offset: parseInt(offset as string)
      }
    });
  })
);

// 取消工作流
router.post(
  '/instances/:id/cancel',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    await realWorkflowEngine.cancelWorkflow(id);
    
    res.json({
      status: 'success',
      message: '工作流已取消'
    });
  })
);

// 获取预定义的工作流模板
router.get(
  '/templates',
  asyncHandler(async (req, res) => {
    const templates = [
      {
        id: 'web-app-ci-cd',
        name: 'Web应用 CI/CD',
        description: '完整的Web应用持续集成和部署流程',
        nodes: [
          {
            id: 'code-gen',
            name: '代码生成',
            type: 'code_generation',
            config: { language: 'typescript', framework: 'react' },
            dependencies: []
          },
          {
            id: 'code-review',
            name: '代码审查',
            type: 'code_review',
            config: {},
            dependencies: ['code-gen']
          },
          {
            id: 'build',
            name: '构建',
            type: 'build',
            config: { buildCommand: 'npm run build' },
            dependencies: ['code-review']
          },
          {
            id: 'test',
            name: '测试',
            type: 'test',
            config: {},
            dependencies: ['build']
          },
          {
            id: 'approval',
            name: '生产环境审批',
            type: 'approval',
            config: { approvers: ['manager@company.com'] },
            dependencies: ['test']
          },
          {
            id: 'deploy-prod',
            name: '部署到生产环境',
            type: 'deploy',
            config: { environment: 'prod', strategy: 'canary' },
            dependencies: ['approval']
          },
          {
            id: 'notify',
            name: '发送通知',
            type: 'notification',
            config: {},
            dependencies: ['deploy-prod']
          }
        ]
      },
      {
        id: 'microservice-deploy',
        name: '微服务部署',
        description: '微服务架构的自动化部署流程',
        nodes: [
          {
            id: 'gen-api',
            name: '生成API服务',
            type: 'code_generation',
            config: { language: 'typescript', framework: 'nestjs' },
            dependencies: []
          },
          {
            id: 'gen-web',
            name: '生成Web前端',
            type: 'code_generation',
            config: { language: 'typescript', framework: 'nextjs' },
            dependencies: []
          },
          {
            id: 'review-api',
            name: '审查API代码',
            type: 'code_review',
            config: {},
            dependencies: ['gen-api']
          },
          {
            id: 'review-web',
            name: '审查Web代码',
            type: 'code_review',
            config: {},
            dependencies: ['gen-web']
          },
          {
            id: 'build-api',
            name: '构建API镜像',
            type: 'build',
            config: { dockerfile: 'Dockerfile.api' },
            dependencies: ['review-api']
          },
          {
            id: 'build-web',
            name: '构建Web镜像',
            type: 'build',
            config: { dockerfile: 'Dockerfile.web' },
            dependencies: ['review-web']
          },
          {
            id: 'test-all',
            name: '运行集成测试',
            type: 'test',
            config: {},
            dependencies: ['build-api', 'build-web']
          },
          {
            id: 'deploy-k8s',
            name: '部署到K8s',
            type: 'deploy',
            config: { environment: 'staging', strategy: 'rolling' },
            dependencies: ['test-all']
          }
        ]
      },
      {
        id: 'mobile-app',
        name: '移动应用开发',
        description: 'React Native移动应用完整开发流程',
        nodes: [
          {
            id: 'gen-mobile',
            name: '生成移动应用代码',
            type: 'code_generation',
            config: { language: 'typescript', framework: 'react-native' },
            dependencies: []
          },
          {
            id: 'review',
            name: '代码审查',
            type: 'code_review',
            config: {},
            dependencies: ['gen-mobile']
          },
          {
            id: 'build-ios',
            name: '构建iOS应用',
            type: 'build',
            config: { platform: 'ios' },
            dependencies: ['review']
          },
          {
            id: 'build-android',
            name: '构建Android应用',
            type: 'build',
            config: { platform: 'android' },
            dependencies: ['review']
          },
          {
            id: 'test',
            name: '运行测试',
            type: 'test',
            config: {},
            dependencies: ['build-ios', 'build-android']
          },
          {
            id: 'deploy-beta',
            name: '发布测试版',
            type: 'deploy',
            config: { environment: 'beta', strategy: 'rolling' },
            dependencies: ['test']
          }
        ]
      }
    ];
    
    res.json({
      status: 'success',
      data: templates
    });
  })
);

// 获取项目的部署信息
router.get(
  '/deployments/:projectId',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const deployment = await realWorkflowEngine.getDeployment(projectId);
    
    if (!deployment) {
      throw new AppError('项目未部署或部署已停止', 404);
    }
    
    res.json({
      status: 'success',
      data: deployment
    });
  })
);

// 获取所有正在运行的部署
router.get(
  '/deployments',
  asyncHandler(async (req, res) => {
    const deployments = realWorkflowEngine.getAllDeployments();
    
    res.json({
      status: 'success',
      data: deployments
    });
  })
);

// 停止部署
router.post(
  '/deployments/:projectId/stop',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const stopped = await realWorkflowEngine.stopDeployment(projectId);
    
    if (!stopped) {
      throw new AppError('项目未部署或部署已停止', 404);
    }
    
    res.json({
      status: 'success',
      message: '部署已停止'
    });
  })
);

export default router;
