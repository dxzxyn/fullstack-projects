import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateFavoriteDto, FavoriteType } from './dto/create-favorite.dto'
import { FavoriteQueryDto } from './dto/favorite-query.dto'

@Injectable()
export class FavoritesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateFavoriteDto) {
    // 确保用户记录存在（小程序临时 userId 可能没有对应用户）
    await this.prisma.user.upsert({
      where: { id: dto.userId },
      update: {},
      create: { id: dto.userId },
    })

    // 如果已存在其他类型的收藏，先删除（一个餐厅只能有一种收藏状态）
    await this.prisma.favorite.deleteMany({
      where: {
        userId: dto.userId,
        restaurantId: dto.restaurantId,
      },
    })

    return this.prisma.favorite.create({
      data: {
        userId: dto.userId,
        restaurantId: dto.restaurantId,
        type: dto.type,
      },
      include: {
        restaurant: true,
      },
    })
  }

  async findAll(query: FavoriteQueryDto) {
    const where: any = {
      userId: query.userId,
    }

    if (query.type) {
      where.type = query.type
    }

    const favorites = await this.prisma.favorite.findMany({
      where,
      include: {
        restaurant: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    return favorites
  }

  async findOne(userId: string, restaurantId: string) {
    return this.prisma.favorite.findFirst({
      where: {
        userId,
        restaurantId,
      },
      include: {
        restaurant: true,
      },
    })
  }

  async remove(userId: string, restaurantId: string, type?: FavoriteType) {
    const where: any = {
      userId,
      restaurantId,
    }

    if (type) {
      where.type = type
    }

    const favorite = await this.prisma.favorite.findFirst({
      where,
    })

    if (!favorite) {
      throw new NotFoundException('收藏记录不存在')
    }

    await this.prisma.favorite.deleteMany({
      where,
    })

    return { success: true }
  }
}
