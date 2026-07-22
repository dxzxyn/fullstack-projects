const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: 'postgresql://lightfood:lightfood123@localhost:5433/lightfood?schema=public',
    },
  },
})

const achievements = [
  {
    code: 'first_food_log',
    name: '初次记录',
    description: '发布了第一条食记',
    icon: '📝',
    condition: '发布 1 条食记',
  },
  {
    code: 'food_log_5',
    name: '食记达人',
    description: '累计发布了 5 条食记',
    icon: '📸',
    condition: '发布 5 条食记',
  },
  {
    code: 'first_favorite',
    name: '收藏新手',
    description: '收藏了第一家餐厅',
    icon: '⭐',
    condition: '收藏 1 家餐厅',
  },
  {
    code: 'favorite_10',
    name: '宝藏猎人',
    description: '累计收藏了 10 家餐厅',
    icon: '💎',
    condition: '收藏 10 家餐厅',
  },
  {
    code: 'set_goal',
    name: '健康启程',
    description: '设置了健康目标',
    icon: '🎯',
    condition: '设置每日卡路里目标',
  },
  {
    code: 'explorer_3',
    name: '轻食探索家',
    description: '浏览过 3 家餐厅详情',
    icon: '🥗',
    condition: '浏览 3 家餐厅详情',
  },
]

async function main() {
  for (const item of achievements) {
    await prisma.achievement.upsert({
      where: { code: item.code },
      update: item,
      create: item,
    })
  }
  console.log(`Seeded ${achievements.length} achievements`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
