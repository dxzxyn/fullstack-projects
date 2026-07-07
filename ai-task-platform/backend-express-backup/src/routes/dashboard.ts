import { Router } from 'express';
import { prisma } from '../config/database';
import { authenticate } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

// 所有路由都需要认证
router.use(authenticate);

// 获取统计数据
router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    // 获取用户的任务统计
    const [
      totalTasks,
      completedTasks,
      inProgressTasks,
      todoTasks,
      overdueTasks,
    ] = await Promise.all([
      prisma.task.count({
        where: {
          OR: [
            { creatorId: userId },
            { assigneeId: userId },
          ],
        },
      }),
      prisma.task.count({
        where: {
          OR: [
            { creatorId: userId },
            { assigneeId: userId },
          ],
          status: 'DONE',
        },
      }),
      prisma.task.count({
        where: {
          OR: [
            { creatorId: userId },
            { assigneeId: userId },
          ],
          status: 'IN_PROGRESS',
        },
      }),
      prisma.task.count({
        where: {
          OR: [
            { creatorId: userId },
            { assigneeId: userId },
          ],
          status: 'TODO',
        },
      }),
      prisma.task.count({
        where: {
          OR: [
            { creatorId: userId },
            { assigneeId: userId },
          ],
          status: { not: 'DONE' },
          dueDate: { lt: new Date() },
        },
      }),
    ]);

    const completionRate = totalTasks > 0 
      ? Math.round((completedTasks / totalTasks) * 100) 
      : 0;

    res.json({
      status: 'success',
      data: {
        totalTasks,
        completedTasks,
        inProgressTasks,
        todoTasks,
        overdueTasks,
        completionRate,
      },
    });
  })
);

// 获取任务趋势
router.get(
  '/trends',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { period = '30d' } = req.query;

    // 计算日期范围
    const days = parseInt(period as string) || 30;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // 获取每日任务创建和完成数量
    const tasks = await prisma.task.findMany({
      where: {
        OR: [
          { creatorId: userId },
          { assigneeId: userId },
        ],
        createdAt: { gte: startDate },
      },
      select: {
        createdAt: true,
        completedAt: true,
      },
    });

    // 按日期分组统计
    const trendsMap = new Map();
    
    for (let i = 0; i < days; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      trendsMap.set(dateStr, { date: dateStr, created: 0, completed: 0 });
    }

    tasks.forEach(task => {
      const createdDate = task.createdAt.toISOString().split('T')[0];
      if (trendsMap.has(createdDate)) {
        trendsMap.get(createdDate).created++;
      }
      
      if (task.completedAt) {
        const completedDate = task.completedAt.toISOString().split('T')[0];
        if (trendsMap.has(completedDate)) {
          trendsMap.get(completedDate).completed++;
        }
      }
    });

    const trends = Array.from(trendsMap.values()).reverse();

    res.json({
      status: 'success',
      data: trends,
    });
  })
);

// 获取团队效率
router.get(
  '/team-efficiency',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    // 获取用户参与的项目成员
    const userProjects = await prisma.projectMember.findMany({
      where: { userId },
      select: { projectId: true },
    });

    const projectIds = userProjects.map(p => p.projectId);

    // 获取项目成员的任务完成情况
    const members = await prisma.projectMember.findMany({
      where: {
        projectId: { in: projectIds },
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatar: true,
          },
        },
      },
    });

    const memberStats = await Promise.all(
      members.map(async (member) => {
        const [total, completed] = await Promise.all([
          prisma.task.count({
            where: {
              assigneeId: member.userId,
              projectId: member.projectId,
            },
          }),
          prisma.task.count({
            where: {
              assigneeId: member.userId,
              projectId: member.projectId,
              status: 'DONE',
            },
          }),
        ]);

        return {
          user: member.user,
          total,
          completed,
          completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
        };
      })
    );

    res.json({
      status: 'success',
      data: memberStats,
    });
  })
);

export default router;
