import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { authenticate } from '../middleware/auth';
import { CodeGenerationService, CodeExecutionService } from '../services/codeExecutionService';
import { enqueueAICodeGen, getAICodeGenStatus } from '../services/aiGenerationQueue';
import { prisma } from '../config/database';
import { cacheUtils } from '../config/redis';

const router = Router();

// 代码生成接口 - 异步投递到队列
router.post(
  '/generate',
  [
    authenticate,
    body('taskTitle').notEmpty().withMessage('任务标题不能为空'),
    body('taskDescription').optional().isString(),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(errors.array()[0].msg, 400);
    }

    const { taskTitle, taskDescription = '' } = req.body;

    // 投递到队列，立即返回 jobId（前端轮询获取结果）
    const jobId = await enqueueAICodeGen(
      taskTitle,
      taskDescription,
      req.user!.id
    );

    res.json({
      status: 'success',
      message: '代码生成任务已提交',
      data: {
        jobId,
        status: 'queued'
      }
    });
  })
);

// 查询代码生成任务状态
router.get(
  '/generate/status/:jobId',
  authenticate,
  asyncHandler(async (req, res) => {
    const { jobId } = req.params;

    const status = await getAICodeGenStatus(jobId);

    if (!status) {
      throw new AppError('任务不存在', 404);
    }

    res.json({
      status: 'success',
      data: status
    });
  })
);

// 执行代码接口
router.post(
  '/execute',
  [
    authenticate,
    body('code').notEmpty().withMessage('代码不能为空'),
    body('language').notEmpty().withMessage('语言不能为空'),
    body('testCode').optional().isString(),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(errors.array()[0].msg, 400);
    }

    const { code, language, testCode } = req.body;

    // 执行代码
    const result = await CodeExecutionService.executeCode(code, language, testCode);

    // 记录执行历史
    await prisma.codeExecution.create({
      data: {
        code: code.substring(0, 1000), // 只保存前1000字符
        language,
        success: result.success,
        output: result.output,
        error: result.error,
        executionTime: result.executionTime,
        userId: req.user!.id,
      },
    });

    res.json({
      status: 'success',
      data: result,
    });
  })
);

// 获取代码项目列表
router.get(
  '/projects',
  authenticate,
  asyncHandler(async (req, res) => {
    const cacheKey = `code:projects:${req.user!.id}`;
    const cached = await cacheUtils.get(cacheKey);

    if (cached) {
      return res.json({
        status: 'success',
        data: cached,
      });
    }

    const projects = await prisma.codeProject.findMany({
      where: { userId: req.user!.id },
      include: {
        files: {
          select: {
            id: true,
            filename: true,
            language: true,
            description: true,
          },
        },
        _count: {
          select: { files: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // 缓存结果
    await cacheUtils.set(cacheKey, projects, 300);

    res.json({
      status: 'success',
      data: projects,
    });
  })
);

// 获取单个代码项目
router.get(
  '/projects/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const cacheKey = `code:project:${id}`;
    const cached = await cacheUtils.get(cacheKey);

    if (cached) {
      return res.json({
        status: 'success',
        data: cached,
      });
    }

    const project = await prisma.codeProject.findFirst({
      where: {
        id,
        userId: req.user!.id,
      },
      include: {
        files: true,
      },
    });

    if (!project) {
      throw new AppError('代码项目不存在', 404);
    }

    // 缓存结果
    await cacheUtils.set(cacheKey, project, 300);

    res.json({
      status: 'success',
      data: project,
    });
  })
);

// 执行代码项目中的文件
router.post(
  '/projects/:id/execute/:fileId',
  authenticate,
  asyncHandler(async (req, res) => {
    const { id, fileId } = req.params;

    const project = await prisma.codeProject.findFirst({
      where: {
        id,
        userId: req.user!.id,
      },
      include: {
        files: true,
      },
    });

    if (!project) {
      throw new AppError('代码项目不存在', 404);
    }

    const file = project.files.find(f => f.id === fileId);
    if (!file) {
      throw new AppError('代码文件不存在', 404);
    }

    // 打印代码用于调试
    console.log('=== 数据库中的代码 ===');
    console.log(file.code.substring(0, 500));
    console.log('=== 代码结束 ===');

    // 执行代码
    const result = await CodeExecutionService.executeCode(
      file.code,
      file.language,
      file.testCode || undefined
    );

    // 更新文件执行状态
    await prisma.codeFile.update({
      where: { id: fileId },
      data: {
        lastExecutedAt: new Date(),
        executionCount: { increment: 1 },
      },
    });

    // 记录执行历史
    await prisma.codeExecution.create({
      data: {
        code: file.code.substring(0, 1000),
        language: file.language,
        success: result.success,
        output: result.output,
        error: result.error,
        executionTime: result.executionTime,
        userId: req.user!.id,
        fileId: file.id,
      },
    });

    res.json({
      status: 'success',
      data: result,
    });
  })
);

// 获取执行历史
router.get(
  '/executions',
  authenticate,
  asyncHandler(async (req, res) => {
    const executions = await prisma.codeExecution.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        file: {
          select: {
            filename: true,
            project: {
              select: { name: true },
            },
          },
        },
      },
    });

    res.json({
      status: 'success',
      data: executions,
    });
  })
);

export default router;
