import { Controller, Get, Post, Delete, Body, Param, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ProjectsService } from './projects.service';
import { JwtAuthGuard } from '../common/guards/jwt.guard';

@ApiTags('Projects & Shop')
@Controller('projects')
export class ProjectsController {
  constructor(private projectsService: ProjectsService) {}

  // 商品 API
  @Get('products')
  @ApiOperation({ summary: '商品列表' })
  async getProducts() {
    return this.projectsService.getProducts();
  }

  @Get('products/:id')
  @ApiOperation({ summary: '商品详情' })
  async getProduct(@Param('id') id: string) {
    return this.projectsService.getProduct(id);
  }

  @Post('products')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '创建商品' })
  async createProduct(@Body() body: { name: string; description?: string; price: number; image?: string; category?: string; stock?: number }) {
    return this.projectsService.createProduct(body);
  }

  // 购物车 API
  @Get('cart')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '我的购物车' })
  async getCart(@Req() req) {
    return this.projectsService.getCart(req.user.userId);
  }

  @Post('cart')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '添加购物车' })
  async addToCart(@Req() req, @Body() body: { productId: string; quantity?: number }) {
    return this.projectsService.addToCart(req.user.userId, body.productId, body.quantity);
  }

  @Delete('cart/:itemId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '删除购物车项' })
  async removeFromCart(@Param('itemId') itemId: string) {
    return this.projectsService.removeFromCart(itemId);
  }

  // 代码项目
  @Get('code')
  @ApiOperation({ summary: '代码项目列表' })
  async getCodeProjects() {
    return this.projectsService.getCodeProjects();
  }
}