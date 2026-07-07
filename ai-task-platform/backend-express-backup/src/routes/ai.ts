import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticate } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { AIService } from '../services/aiService';

const router = Router();

// 所有路由都需要认证
router.use(authenticate);

// AI任务分解
router.post(
  '/breakdown',
  [
    body('title').trim().notEmpty().withMessage('任务标题不能为空'),
    body('description').optional().trim(),
    body('context').optional().trim(),
  ],
  asyncHandler(async (req, res) => {
    const { title, description, context } = req.body;

    const subtasks = await AIService.breakdownTask(
      title,
      description || '',
      context
    );

    res.json({
      status: 'success',
      data: subtasks,
    });
  })
);

// 智能优先级推荐
router.post(
  '/suggest-priority',
  [
    body('title').trim().notEmpty().withMessage('任务标题不能为空'),
    body('description').optional().trim(),
    body('deadline').optional().isISO8601(),
    body('currentWorkload').optional().isInt({ min: 0, max: 100 }),
  ],
  asyncHandler(async (req, res) => {
    const { title, description, deadline, currentWorkload } = req.body;

    const suggestion = await AIService.suggestPriority(
      title,
      description || '',
      deadline ? new Date(deadline) : undefined,
      currentWorkload
    );

    res.json({
      status: 'success',
      data: suggestion,
    });
  })
);

// 智能任务分配建议
router.post(
  '/suggest-assignment',
  [
    body('title').trim().notEmpty().withMessage('任务标题不能为空'),
    body('description').optional().trim(),
    body('teamMembers').isArray().withMessage('团队成员必须是数组'),
  ],
  asyncHandler(async (req, res) => {
    const { title, description, teamMembers } = req.body;

    const suggestion = await AIService.suggestAssignment(
      title,
      description || '',
      teamMembers
    );

    res.json({
      status: 'success',
      data: suggestion,
    });
  })
);

// 任务风险分析
router.post(
  '/analyze-risk',
  [
    body('title').trim().notEmpty().withMessage('任务标题不能为空'),
    body('description').optional().trim(),
    body('estimatedHours').isInt({ min: 1 }),
    body('deadline').optional().isISO8601(),
  ],
  asyncHandler(async (req, res) => {
    const { title, description, estimatedHours, deadline } = req.body;

    const risks = await AIService.analyzeRisk(
      title,
      description || '',
      estimatedHours,
      deadline ? new Date(deadline) : undefined
    );

    res.json({
      status: 'success',
      data: risks,
    });
  })
);

export default router;
