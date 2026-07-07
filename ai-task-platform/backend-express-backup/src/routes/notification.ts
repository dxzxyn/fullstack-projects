import { Router } from 'express';
import { prisma } from '../config/database';
import { authenticate } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

// 所有路由都需要认证
router.use(authenticate);

// 获取通知列表
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page = '1', limit = '20', unreadOnly = 'false' } = req.query;
    
    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
    const take = parseInt(limit as string);

    const where: { userId: string; read?: boolean } = {
      userId: req.user!.id,
    };

    if (unreadOnly === 'true') {
      where.read = false;
    }

    const [notifications, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      prisma.notification.count({ where: { userId: req.user!.id } }),
      prisma.notification.count({
        where: { userId: req.user!.id, read: false },
      }),
    ]);

    res.json({
      status: 'success',
      data: {
        notifications,
        pagination: {
          page: parseInt(page as string),
          limit: take,
          total,
          totalPages: Math.ceil(total / take),
        },
        unreadCount,
      },
    });
  })
);

// 标记通知为已读
router.patch(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const notification = await prisma.notification.updateMany({
      where: {
        id,
        userId: req.user!.id,
      },
      data: { read: true },
    });

    if (notification.count === 0) {
      return res.status(404).json({
        status: 'error',
        message: '通知不存在',
      });
    }

    res.json({
      status: 'success',
      message: '通知已标记为已读',
    });
  })
);

// 标记所有通知为已读
router.patch(
  '/read-all',
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({
      where: {
        userId: req.user!.id,
        read: false,
      },
      data: { read: true },
    });

    res.json({
      status: 'success',
      message: '所有通知已标记为已读',
    });
  })
);

// 删除通知
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    await prisma.notification.deleteMany({
      where: {
        id,
        userId: req.user!.id,
      },
    });

    res.json({
      status: 'success',
      message: '通知已删除',
    });
  })
);

export default router;
