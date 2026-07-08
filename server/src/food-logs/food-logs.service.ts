import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { UsersService } from '../users/users.service'
import { CreateFoodLogDto } from './dto/create-food-log.dto'
import { QueryFoodLogDto } from './dto/query-food-log.dto'

@Injectable()
export class FoodLogsService {
  constructor(
    private prisma: PrismaService,
    private usersService: UsersService,
  ) {}

  async create(dto: CreateFoodLogDto) {
    // 确保用户存在（与收藏逻辑保持一致，使用本地临时 userId）
    await this.prisma.user.upsert({
      where: { id: dto.userId },
      update: {},
      create: { id: dto.userId },
    })

    // 如果传了餐厅ID，校验餐厅存在
    if (dto.restaurantId) {
      const restaurant = await this.prisma.restaurant.findUnique({
        where: { id: dto.restaurantId },
      })
      if (!restaurant) {
        throw new NotFoundException('餐厅不存在')
      }
    }

    // 如果传了菜品ID，校验菜品存在且属于对应餐厅
    if (dto.dishId) {
      const dish = await this.prisma.dish.findUnique({
        where: { id: dto.dishId },
      })
      if (!dish) {
        throw new NotFoundException('菜品不存在')
      }
      if (dto.restaurantId && dish.restaurantId !== dto.restaurantId) {
        throw new BadRequestException('菜品不属于该餐厅')
      }
    }

    const foodLog = await this.prisma.foodLog.create({
      data: {
        userId: dto.userId,
        restaurantId: dto.restaurantId || null,
        dishId: dto.dishId || null,
        photos: dto.photos || [],
        rating: dto.rating || 'worth_trying',
        diary: dto.diary || null,
        calories: dto.calories || null,
      },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            cover: true,
            district: true,
          },
        },
        dish: {
          select: {
            id: true,
            name: true,
            cover: true,
          },
        },
      },
    })

    // 发布食记奖励积分
    await this.usersService.addPoints(
      dto.userId,
      10,
      'publish_food_log',
      '发布食记',
    )

    return foodLog
  }

  async findAll(query: QueryFoodLogDto) {
    const page = query.page || 1
    const pageSize = query.pageSize || 10
    const skip = (page - 1) * pageSize

    const where: any = {}
    if (query.userId) {
      where.userId = query.userId
    }
    if (query.restaurantId) {
      where.restaurantId = query.restaurantId
    }

    const [list, total] = await Promise.all([
      this.prisma.foodLog.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          restaurant: {
            select: {
              id: true,
              name: true,
              cover: true,
              district: true,
            },
          },
          dish: {
            select: {
              id: true,
              name: true,
              cover: true,
            },
          },
        },
      }),
      this.prisma.foodLog.count({ where }),
    ])

    return {
      list,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    }
  }
}
