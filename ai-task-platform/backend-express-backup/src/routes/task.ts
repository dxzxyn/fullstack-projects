import { Router } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { prisma } from '../config/database';
import { authenticate, checkProjectAccess } from '../middleware/auth';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { cacheUtils } from '../config/redis';
import { AIService } from '../services/aiService';
import { logger } from '../utils/logger';

const router = Router();

// 根据任务标题和描述分析预估时间（小时）
function analyzeEstimatedHours(title: string, description: string | null, priority: string): number {
  const text = ((title || '') + ' ' + (description || '')).toLowerCase();

  // 基础分析：根据关键词判断复杂度
  let baseHours = 1;

  // 大型项目关键词（8-16小时）
  const projectKeywords = ['网站', '系统', '平台', 'app', '应用', '商城', '电商', '完整', '架构', '重构', '从零'];
  // 中型功能关键词（2-6小时）
  const featureKeywords = ['功能', '模块', '接口', 'api', '页面', '组件', '服务', '管理'];
  // 小型任务关键词（0.5-1.5小时）
  const simpleKeywords = ['修复', 'bug', '优化', '调整', '更新', '配置', '文档', '测试', '样式', '颜色'];

  if (projectKeywords.some(k => text.includes(k))) {
    baseHours = 8;
  } else if (featureKeywords.some(k => text.includes(k))) {
    baseHours = 3;
  } else if (simpleKeywords.some(k => text.includes(k))) {
    baseHours = 0.5;
  }

  // 根据文本长度微调（描述越详细通常越复杂）
  const charCount = text.length;
  if (charCount > 100) baseHours += 2;
  else if (charCount > 50) baseHours += 1;

  // 优先级调整系数
  const priorityMultiplier: Record<string, number> = {
    'LOW': 0.7,
    'MEDIUM': 1.0,
    'HIGH': 1.3,
    'URGENT': 1.5,
  };
  const multiplier = priorityMultiplier[priority] || 1.0;

  // 计算并限制范围（0.5小时 ~ 16小时）
  let hours = Math.round(baseHours * multiplier * 10) / 10;
  return Math.min(Math.max(hours, 0.5), 16);
}

// 给任务对象附加预估时间
function enrichTaskWithEstimate(task: any): any {
  if (task && !task.estimatedHours) {
    task.estimatedHours = analyzeEstimatedHours(task.title, task.description, task.priority);
  }
  return task;
}

// 所有任务路由都需要认证
router.use(authenticate);

// 获取任务列表
router.get(
  '/',
  [
    query('projectId').optional().isUUID(),
    query('status').optional().isIn(['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE', 'CANCELLED']),
    query('priority').optional().isIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
    query('assigneeId').optional().isUUID(),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(errors.array().map(e => e.msg).join(', '), 400);
    }

    const { 
      projectId, 
      status, 
      priority, 
      assigneeId,
      search,
      page = '1', 
      limit = '20' 
    } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
    const take = parseInt(limit as string);

    // 构建查询条件
    const where: {
      projectId?: string;
      status?: string;
      priority?: string;
      assigneeId?: string;
      OR?: Array<{ title?: { contains: string; mode: 'insensitive' }; description?: { contains: string; mode: 'insensitive' } }>;
    } = {};

    if (projectId) where.projectId = projectId as string;
    if (status) where.status = status as string;
    if (priority) where.priority = priority as string;
    if (assigneeId) where.assigneeId = assigneeId as string;
    
    if (search) {
      where.OR = [
        { title: { contains: search as string, mode: 'insensitive' } },
        { description: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    // 检查缓存
    const cacheKey = `tasks:list:${JSON.stringify(where)}:${page}:${limit}`;
    const cached = await cacheUtils.get(cacheKey);
    if (cached) {
      return res.json({
        status: 'success',
        data: cached,
        fromCache: true,
      });
    }

    // 查询任务
    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        include: {
          creator: {
            select: { id: true, username: true, avatar: true },
          },
          assignee: {
            select: { id: true, username: true, avatar: true },
          },
          project: {
            select: { id: true, name: true },
          },
          tags: {
            include: {
              tag: true,
            },
          },
          _count: {
            select: { subTasks: true, comments: true },
          },
        },
        skip,
        take,
        orderBy: [
          { priority: 'desc' },
          { dueDate: 'asc' },
          { createdAt: 'desc' },
        ],
      }),
      prisma.task.count({ where }),
    ]);

    // 为每个任务附加预估时间
    const tasksWithEstimate = tasks.map(enrichTaskWithEstimate);

    const result = {
      tasks: tasksWithEstimate,
      pagination: {
        page: parseInt(page as string),
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    };

    // 缓存结果（5分钟）
    await cacheUtils.set(cacheKey, result, 300);

    res.json({
      status: 'success',
      data: result,
    });
  })
);

// 获取单个任务详情
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    // 验证ID不为空
    if (!id || id.trim() === '') {
      throw new AppError('任务ID不能为空', 400);
    }

    // 检查缓存
    const cacheKey = `task:${id}`;
    const cached = await cacheUtils.get(cacheKey);
    if (cached) {
      return res.json({
        status: 'success',
        data: cached,
        fromCache: true,
      });
    }

    const task = await prisma.task.findUnique({
      where: { id },
      include: {
        creator: {
          select: { id: true, username: true, avatar: true },
        },
        assignee: {
          select: { id: true, username: true, avatar: true },
        },
        project: {
          select: { id: true, name: true },
        },
        subTasks: {
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
          },
        },
        parent: {
          select: {
            id: true,
            title: true,
          },
        },
        comments: {
          include: {
            user: {
              select: { id: true, username: true, avatar: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
        tags: {
          include: {
            tag: true,
          },
        },
        activities: {
          include: {
            user: {
              select: { id: true, username: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });

    if (!task) {
      throw new AppError('任务不存在', 404);
    }

    // 附加预估时间
    enrichTaskWithEstimate(task);

    // 缓存结果（10分钟）
    await cacheUtils.set(cacheKey, task, 600);

    res.json({
      status: 'success',
      data: task,
    });
  })
);

// 创建任务
router.post(
  '/',
  [
    body('title').trim().notEmpty().withMessage('任务标题不能为空'),
    body('description').optional().trim(),
    body('projectId').optional().isUUID(),
    body('priority').optional().isIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
    body('dueDate').optional().isISO8601(),
    body('assigneeId').optional().isUUID(),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(errors.array().map(e => e.msg).join(', '), 400);
    }

    const { title, description, projectId, priority, dueDate, assigneeId, parentId } = req.body;

    // 验证项目权限
    if (projectId) {
      const membership = await prisma.projectMember.findUnique({
        where: {
          userId_projectId: {
            userId: req.user!.id,
            projectId: projectId,
          },
        },
      });

      if (!membership) {
        throw new AppError('没有权限在此项目中创建任务', 403);
      }
    }

    // 创建任务
    const task = await prisma.task.create({
      data: {
        title,
        description,
        priority: priority || 'MEDIUM',
        dueDate: dueDate ? new Date(dueDate) : null,
        creatorId: req.user!.id,
        assigneeId: assigneeId || null,
        projectId: projectId || null,
        parentId: parentId || null,
      },
      include: {
        creator: {
          select: { id: true, username: true, avatar: true },
        },
        assignee: {
          select: { id: true, username: true, avatar: true },
        },
        project: {
          select: { id: true, name: true },
        },
      },
    });

    // 记录活动
    await prisma.activity.create({
      data: {
        action: 'TASK_CREATED',
        description: `创建了任务 "${title}"`,
        userId: req.user!.id,
        taskId: task.id,
      },
    });

    // 清除相关缓存
    await cacheUtils.delPattern('tasks:list:*');

    // 附加预估时间
    enrichTaskWithEstimate(task);

    logger.info(`任务创建: ${task.id} by ${req.user!.id}`);

    res.status(201).json({
      status: 'success',
      message: '任务创建成功',
      data: task,
    });
  })
);

// 更新任务
router.patch(
  '/:id',
  [
    param('id').isUUID(),
    body('title').optional().trim(),
    body('description').optional().trim(),
    body('status').optional().isIn(['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE', 'CANCELLED']),
    body('priority').optional().isIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
    body('dueDate').optional().isISO8601(),
    body('assigneeId').optional().isUUID(),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(errors.array().map(e => e.msg).join(', '), 400);
    }

    const { id } = req.params;
    const updateData = req.body;

    // 查找任务
    const existingTask = await prisma.task.findUnique({
      where: { id },
    });

    if (!existingTask) {
      throw new AppError('任务不存在', 404);
    }

    // 检查权限（创建者或管理员可以编辑）
    if (existingTask.creatorId !== req.user!.id && req.user!.role !== 'ADMIN') {
      throw new AppError('没有权限编辑此任务', 403);
    }

    // 处理日期字段
    if (updateData.dueDate) {
      updateData.dueDate = new Date(updateData.dueDate);
    }

    // 如果状态改为DONE，设置完成时间
    if (updateData.status === 'DONE' && existingTask.status !== 'DONE') {
      updateData.completedAt = new Date();
    }

    // 更新任务
    const task = await prisma.task.update({
      where: { id },
      data: updateData,
      include: {
        creator: {
          select: { id: true, username: true, avatar: true },
        },
        assignee: {
          select: { id: true, username: true, avatar: true },
        },
        project: {
          select: { id: true, name: true },
        },
      },
    });

    // 记录活动
    await prisma.activity.create({
      data: {
        action: 'TASK_UPDATED',
        description: `更新了任务 "${task.title}"`,
        metadata: updateData,
        userId: req.user!.id,
        taskId: task.id,
      },
    });

    // 清除缓存
    await cacheUtils.del(`task:${id}`);
    await cacheUtils.delPattern('tasks:list:*');

    res.json({
      status: 'success',
      message: '任务更新成功',
      data: task,
    });
  })
);

// 更新任务状态（快捷接口）
router.patch(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    if (!id || !status) {
      throw new AppError('任务ID和状态不能为空', 400);
    }

    // 查找任务
    const existingTask = await prisma.task.findUnique({
      where: { id },
    });

    if (!existingTask) {
      throw new AppError('任务不存在', 404);
    }

    const updateData: any = { status };

    // 如果状态改为DONE，设置完成时间
    if (status === 'DONE' && existingTask.status !== 'DONE') {
      updateData.completedAt = new Date();
    }

    // 如果状态改为IN_PROGRESS，记录开始时间
    if (status === 'IN_PROGRESS' && existingTask.status !== 'IN_PROGRESS') {
      updateData.startDate = new Date();
    }

    // 更新任务
    const task = await prisma.task.update({
      where: { id },
      data: updateData,
      include: {
        creator: {
          select: { id: true, username: true, avatar: true },
        },
        assignee: {
          select: { id: true, username: true, avatar: true },
        },
      },
    });

    // 记录活动
    await prisma.activity.create({
      data: {
        action: 'TASK_STATUS_CHANGED',
        description: `将任务 "${task.title}" 状态改为 ${status}`,
        metadata: JSON.stringify({ oldStatus: existingTask.status, newStatus: status }),
        userId: req.user!.id,
        taskId: task.id,
      },
    });

    // 清除缓存
    await cacheUtils.del(`task:${id}`);
    await cacheUtils.delPattern('tasks:list:*');

    res.json({
      status: 'success',
      message: '任务状态更新成功',
      data: task,
    });
  })
);

// 删除任务
router.delete(
  '/:id',
  [param('id').isUUID()],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError('无效的任务ID', 400);
    }

    const { id } = req.params;

    const task = await prisma.task.findUnique({
      where: { id },
    });

    if (!task) {
      throw new AppError('任务不存在', 404);
    }

    // 检查权限
    if (task.creatorId !== req.user!.id && req.user!.role !== 'ADMIN') {
      throw new AppError('没有权限删除此任务', 403);
    }

    // 删除任务（级联删除子任务、评论等）
    await prisma.task.delete({
      where: { id },
    });

    // 记录活动
    await prisma.activity.create({
      data: {
        action: 'TASK_DELETED',
        description: `删除了任务 "${task.title}"`,
        userId: req.user!.id,
      },
    });

    // 清除缓存
    await cacheUtils.del(`task:${id}`);
    await cacheUtils.delPattern('tasks:list:*');

    logger.info(`任务删除: ${id} by ${req.user!.id}`);

    res.json({
      status: 'success',
      message: '任务删除成功',
    });
  })
);

// AI任务分解
router.post(
  '/:id/ai-breakdown',
  [param('id').isUUID()],
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const task = await prisma.task.findUnique({
      where: { id },
    });

    if (!task) {
      throw new AppError('任务不存在', 404);
    }

    // 调用AI服务分解任务
    const subtasks = await AIService.breakdownTask(
      task.title,
      task.description || '',
      task.projectId ? `项目ID: ${task.projectId}` : undefined
    );

    // 创建子任务
    const createdSubtasks = await Promise.all(
      subtasks.map((subtask, index) =>
        prisma.task.create({
          data: {
            title: subtask.title,
            description: subtask.description,
            priority: subtask.priority,
            parentId: task.id,
            projectId: task.projectId,
            creatorId: req.user!.id,
            aiGenerated: true,
            aiConfidence: 0.85,
          },
        })
      )
    );

    // 更新父任务
    await prisma.task.update({
      where: { id },
      data: {
        aiGenerated: true,
        aiSuggestions: JSON.stringify(subtasks),
      },
    });

    // 记录活动
    await prisma.activity.create({
      data: {
        action: 'TASK_AI_BREAKDOWN',
        description: `使用AI将任务分解为 ${subtasks.length} 个子任务`,
        userId: req.user!.id,
        taskId: task.id,
      },
    });

    // 清除缓存
    await cacheUtils.del(`task:${id}`);
    await cacheUtils.delPattern('tasks:list:*');

    res.json({
      status: 'success',
      message: 'AI任务分解完成',
      data: {
        parentTask: task,
        subtasks: createdSubtasks,
      },
    });
  })
);

// AI优先级推荐
router.post(
  '/:id/ai-priority',
  [param('id').isUUID()],
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const task = await prisma.task.findUnique({
      where: { id },
    });

    if (!task) {
      throw new AppError('任务不存在', 404);
    }

    const suggestion = await AIService.suggestPriority(
      task.title,
      task.description || '',
      task.dueDate || undefined
    );

    res.json({
      status: 'success',
      data: suggestion,
    });
  })
);

export default router;
