import { Controller, Get, Post, Body, Query, ValidationPipe } from '@nestjs/common'
import { FoodLogsService } from './food-logs.service'
import { CreateFoodLogDto } from './dto/create-food-log.dto'
import { QueryFoodLogDto } from './dto/query-food-log.dto'

@Controller('api/food-logs')
export class FoodLogsController {
  constructor(private readonly foodLogsService: FoodLogsService) {}

  @Post()
  async create(@Body(ValidationPipe) dto: CreateFoodLogDto) {
    const data = await this.foodLogsService.create(dto)
    return data
  }

  @Get()
  async findAll(@Query(new ValidationPipe({ transform: true })) query: QueryFoodLogDto) {
    const data = await this.foodLogsService.findAll(query)
    return data
  }
}
