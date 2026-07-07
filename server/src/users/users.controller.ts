import {
  Controller,
  Get,
  Put,
  Query,
  Body,
  Param,
} from '@nestjs/common'
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger'
import { UsersService } from './users.service'
import { UpdateUserDto } from './dto/update-user.dto'

@ApiTags('用户中心')
@Controller('api/users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: '获取当前用户档案', description: '返回用户资料、收藏/食记统计、今日卡路里、积分、成就等信息' })
  @ApiQuery({ name: 'userId', required: true, description: '用户ID' })
  getProfile(@Query('userId') userId: string) {
    return this.usersService.getProfile(userId)
  }

  @Put('me')
  @ApiOperation({ summary: '更新用户档案', description: '支持更新昵称、头像、每日卡路里目标' })
  updateProfile(
    @Query('userId') userId: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.updateProfile(userId, dto)
  }

  @Get(':userId/achievements')
  @ApiOperation({ summary: '获取用户成就列表' })
  getAchievements(@Param('userId') userId: string) {
    return this.usersService.getAchievements(userId)
  }
}
