import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

async function main() {
  const seedPath = path.join(__dirname, '..', '..', 'docs', 'huizhou-restaurants-seed.json');
  const raw = fs.readFileSync(seedPath, 'utf-8');
  const data = JSON.parse(raw);

  const restaurants = data.restaurants || [];

  // 种子数据全量重置：清空现有餐厅表后重新导入
  // 注意：生产环境请勿使用 deleteMany，应使用 upsert 或迁移策略
  await prisma.restaurant.deleteMany({});
  console.log('已清空旧餐厅数据，开始重新导入...');

  console.log(`开始导入 ${restaurants.length} 家惠州种子餐厅数据...`);

  for (const item of restaurants) {
    await prisma.restaurant.upsert({
      where: { id: item.id },
      update: {
        name: item.name,
        district: item.district,
        address: item.address,
        type: item.type,
        tags: item.tags || [],
        signatureDishes: item.signatureDishes || [],
        priceMin: item.priceRange?.min ?? 0,
        priceMax: item.priceRange?.max ?? 0,
        rating: item.rating ?? 0,
        healthScore: item.healthScore ?? 0,
        isVerified: item.isVerified ?? false,
        status: item.status ?? '待验证',
        cover: item.cover || null,
        lat: item.lat ?? null,
        lng: item.lng ?? null,
        description: item.description || null,
        specialOffer: item.specialOffer || null,
        specialOfferEnd: item.specialOfferEnd ? new Date(item.specialOfferEnd) : null,
        createdAt: item.createdAt ? new Date(item.createdAt) : undefined,
      },
      create: {
        id: item.id,
        name: item.name,
        district: item.district,
        address: item.address,
        type: item.type,
        tags: item.tags || [],
        signatureDishes: item.signatureDishes || [],
        priceMin: item.priceRange?.min ?? 0,
        priceMax: item.priceRange?.max ?? 0,
        rating: item.rating ?? 0,
        healthScore: item.healthScore ?? 0,
        isVerified: item.isVerified ?? false,
        status: item.status ?? '待验证',
        cover: item.cover || null,
        lat: item.lat ?? null,
        lng: item.lng ?? null,
        description: item.description || null,
        specialOffer: item.specialOffer || null,
        specialOfferEnd: item.specialOfferEnd ? new Date(item.specialOfferEnd) : null,
        createdAt: item.createdAt ? new Date(item.createdAt) : undefined,
      },
    });
  }

  console.log('种子数据导入完成 ✅');
}

main()
  .catch((e) => {
    console.error('种子数据导入失败 ❌', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
