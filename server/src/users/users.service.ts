import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { UpdateUserDto } from './dto/update-user.dto'

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 获取用户完整档案（含统计、积分、成就、今日卡路里）
   */
  async getProfile(userId: string) {
    // 确保用户存在
    let user = await this.prisma.user.findUnique({
      where: { id: userId },
    })

    if (!user) {
      user = await this.prisma.user.create({
        data: { id: userId },
      })
    }

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(today.getDate() + 1)

    const [
      favoriteCount,
      foodLogCount,
      todayCalories,
      totalPoints,
      achievements,
      pointRecords,
    ] = await Promise.all([
      this.prisma.favorite.count({ where: { userId } }),
      this.prisma.foodLog.count({ where: { userId } }),
      this.prisma.foodLog.aggregate({
        where: {
          userId,
          logDate: {
            gte: today,
            lt: tomorrow,
          },
          calories: { not: null },
        },
        _sum: { calories: true },
      }),
      this.prisma.pointRecord.aggregate({
        where: { userId },
        _sum: { points: true },
      }),
      this.prisma.userAchievement.findMany({
        where: { userId },
        include: {
          achievement: {
            select: {
              code: true,
              name: true,
              description: true,
              icon: true,
            },
          },
        },
        orderBy: { unlockedAt: 'desc' },
      }),
      this.prisma.pointRecord.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ])

    return {
      id: user.id,
      nickname: user.nickname,
      avatar: user.avatar,
      dailyCalorieGoal: user.dailyCalorieGoal,
      stats: {
        favoriteCount,
        foodLogCount,
        todayCalories: todayCalories._sum.calories || 0,
        totalPoints: totalPoints._sum.points || 0,
      },
      achievements: achievements.map((item) => ({
        code: item.achievement.code,
        name: item.achievement.name,
        description: item.achievement.description,
        icon: item.achievement.icon,
        unlockedAt: item.unlockedAt,
      })),
      recentPoints: pointRecords,
    }
  }

  /**
   * 更新用户档案
   */
  async updateProfile(userId: string, dto: UpdateUserDto) {
    const data: any = {}
    if (dto.nickname !== undefined) data.nickname = dto.nickname
    if (dto.avatar !== undefined) data.avatar = dto.avatar
    if (dto.dailyCalorieGoal !== undefined)
      data.dailyCalorieGoal = dto.dailyCalorieGoal

    const user = await this.prisma.user.upsert({
      where: { id: userId },
      update: data,
      create: { id: userId, ...data },
    })

    // 首次设置健康目标奖励积分
    if (dto.dailyCalorieGoal !== undefined) {
      const hasGoalPoints = await this.hasPointAction(userId, 'set_goal')
      if (!hasGoalPoints) {
        await this.addPoints(userId, 5, 'set_goal', '设置健康目标')
      }
    }

    return user
  }

  /**
   * 增加用户积分
   */
  async addPoints(
    userId: string,
    points: number,
    action: string,
    description?: string,
  ) {
    await this.prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: { id: userId },
    })

    return this.prisma.pointRecord.create({
      data: {
        userId,
        points,
        action,
        description: description || action,
      },
    })
  }

  /**
   * 检查用户是否已有某类积分记录
   */
  async hasPointAction(userId: string, action: string) {
    const count = await this.prisma.pointRecord.count({
      where: { userId, action },
    })
    return count > 0
  }

  /**
   * 获取用户成就列表
   */
  async getAchievements(userId: string) {
    const list = await this.prisma.userAchievement.findMany({
      where: { userId },
      include: {
        achievement: {
          select: {
            code: true,
            name: true,
            description: true,
            icon: true,
          },
        },
      },
      orderBy: { unlockedAt: 'desc' },
    })

    return list.map((item) => ({
      code: item.achievement.code,
      name: item.achievement.name,
      description: item.achievement.description,
      icon: item.achievement.icon,
      unlockedAt: item.unlockedAt,
    }))
  }
}
