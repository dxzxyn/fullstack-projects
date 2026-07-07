import { Router } from 'express';
import { prisma } from '../config/database';
import { authenticate } from '../middleware/auth';
import { AppError, asyncHandler } from '../middleware/errorHandler';

const router = Router();

// 所有路由都需要认证
router.use(authenticate);

// 获取当前用户信息
router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        username: true,
        avatar: true,
        role: true,
        status: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new AppError('用户不存在', 404);
    }

    res.json({
      status: 'success',
      data: user,
    });
  })
);

// 更新用户信息
router.patch(
  '/me',
  asyncHandler(async (req, res) => {
    const { username, avatar } = req.body;

    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        username,
        avatar,
      },
      select: {
        id: true,
        email: true,
        username: true,
        avatar: true,
        role: true,
        status: true,
      },
    });

    res.json({
      status: 'success',
      message: '用户信息更新成功',
      data: user,
    });
  })
);

// 搜索用户
router.get(
  '/search',
  asyncHandler(async (req, res) => {
    const { q } = req.query;

    if (!q || typeof q !== 'string') {
      throw new AppError('搜索关键词不能为空', 400);
    }

    const users = await prisma.user.findMany({
      where: {
        OR: [
          { username: { contains: q } },
          { email: { contains: q } },
        ],
        status: 'ACTIVE',
      },
      select: {
        id: true,
        username: true,
        email: true,
        avatar: true,
      },
      take: 10,
    });

    res.json({
      status: 'success',
      data: users,
    });
  })
);

export default router;
