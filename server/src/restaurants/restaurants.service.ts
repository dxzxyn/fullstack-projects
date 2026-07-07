import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RestaurantQueryDto } from './dto/restaurant-query.dto';

@Injectable()
export class RestaurantsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Haversine 公式计算两点球面距离（单位：km）
   */
  private haversineDistance(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number,
  ): number {
    const R = 6371; // 地球半径 km
    const dLat = this.toRadians(lat2 - lat1);
    const dLng = this.toRadians(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) *
        Math.cos(this.toRadians(lat2)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  async findAll(query: RestaurantQueryDto) {
    const {
      page = 1,
      pageSize = 10,
      keyword,
      district,
      type,
      tags,
      minHealthScore,
      maxPrice,
      lat,
      lng,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const where: Prisma.RestaurantWhereInput = {};

    if (keyword) {
      where.OR = [
        { name: { contains: keyword, mode: 'insensitive' } },
        { description: { contains: keyword, mode: 'insensitive' } },
        { address: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    if (district) {
      where.district = district;
    }

    if (type) {
      where.type = type;
    }

    if (tags && tags.length > 0) {
      where.tags = {
        hasSome: tags,
      };
    }

    if (minHealthScore !== undefined) {
      where.healthScore = {
        ...(where.healthScore as Prisma.IntFilter),
        gte: minHealthScore,
      };
    }

    if (maxPrice !== undefined) {
      where.priceMin = {
        ...(where.priceMin as Prisma.IntFilter),
        lte: maxPrice,
      };
    }

    const hasLocation = lat != null && lng != null;
    const sortByDistance = sortBy === 'distance';

    let list: Array<Record<string, any>> = [];
    let total = 0;

    if (sortByDistance && hasLocation) {
      // 按距离排序：先查询全部符合条件的数据，计算距离后排序，再内存分页
      const allItems = await this.prisma.restaurant.findMany({ where });
      list = allItems
        .map((item) => ({
          ...item,
          distance:
            item.lat != null && item.lng != null
              ? Number(
                  this.haversineDistance(lat, lng, item.lat, item.lng).toFixed(2),
                )
              : null,
        }))
        .sort((a, b) => {
          // 没有坐标的排在最后
          if (a.distance == null) return 1;
          if (b.distance == null) return -1;
          return sortOrder === 'asc'
            ? a.distance - b.distance
            : b.distance - a.distance;
        });

      total = list.length;
      const skip = (page - 1) * pageSize;
      list = list.slice(skip, skip + pageSize);
    } else {
      // 非距离排序：使用 Prisma 分页
      const skip = (page - 1) * pageSize;

      const orderBy: Prisma.RestaurantOrderByWithRelationInput = {};
      if (sortBy === 'priceMin') {
        orderBy.priceMin = sortOrder as Prisma.SortOrder;
      } else {
        orderBy[sortBy as keyof Prisma.RestaurantOrderByWithRelationInput] =
          sortOrder as Prisma.SortOrder;
      }

      const [items, count] = await Promise.all([
        this.prisma.restaurant.findMany({
          where,
          skip,
          take: pageSize,
          orderBy,
        }),
        this.prisma.restaurant.count({ where }),
      ]);

      total = count;
      list = items.map((item) => ({
        ...item,
        distance:
          hasLocation && item.lat != null && item.lng != null
            ? Number(
                this.haversineDistance(lat, lng, item.lat, item.lng).toFixed(2),
              )
            : null,
      }));
    }

    return {
      list,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async findOne(id: string) {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id },
    });

    if (!restaurant) {
      throw new NotFoundException(`Restaurant with id ${id} not found`);
    }

    return restaurant;
  }
}
