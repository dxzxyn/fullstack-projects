import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProjectsService {
  constructor(private prisma: PrismaService) {}

  // 商品相关
  async getProducts() {
    return this.prisma.product.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async getProduct(id: string) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) throw new NotFoundException('商品不存在');
    return product;
  }

  async createProduct(data: { name: string; description?: string; price: number; image?: string; category?: string; stock?: number }) {
    return this.prisma.product.create({ data });
  }

  // 购物车相关
  async getCart(userId: string) {
    return this.prisma.cart.findUnique({
      where: { userId },
      include: { items: true },
    });
  }

  async addToCart(userId: string, productId: string, quantity: number = 1) {
    let cart = await this.prisma.cart.findUnique({ where: { userId } });
    if (!cart) {
      cart = await this.prisma.cart.create({ data: { userId } });
    }
    return this.prisma.cartItem.create({
      data: { cartId: cart.id, productId, quantity },
    });
  }

  async removeFromCart(itemId: string) {
    return this.prisma.cartItem.delete({ where: { id: itemId } });
  }

  // 代码项目相关
  async getCodeProjects() {
    return this.prisma.codeProject.findMany({
      include: { files: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}