import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('开始初始化演示数据...')

  // 创建演示用户
  const demoPassword = await bcrypt.hash('123456', 12)
  
  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@example.com' },
    update: {},
    create: {
      email: 'demo@example.com',
      username: 'demo_user',
      password: demoPassword,
      role: 'USER',
      status: 'ACTIVE',
    },
  })

  console.log('演示用户创建成功:', demoUser.email)

  // 创建示例项目
  const project = await prisma.project.upsert({
    where: { id: 'demo-project-1' },
    update: {},
    create: {
      id: 'demo-project-1',
      name: 'AI智能任务平台开发',
      description: '使用React和Node.js开发的AI任务管理系统',
      status: 'ACTIVE',
      members: {
        create: {
          userId: demoUser.id,
          role: 'OWNER',
        },
      },
    },
  })

  console.log('示例项目创建成功:', project.name)

  // 创建示例任务
  const tasks = [
    {
      id: 'demo-task-1',
      title: '设计系统架构',
      description: '设计前后端分离的系统架构，确定技术栈',
      status: 'COMPLETED',
      priority: 'HIGH',
    },
    {
      id: 'demo-task-2',
      title: '开发用户认证模块',
      description: '实现JWT认证、注册登录功能',
      status: 'COMPLETED',
      priority: 'HIGH',
    },
    {
      id: 'demo-task-3',
      title: '集成AI任务分解',
      description: '接入OpenAI API，实现智能任务分解功能',
      status: 'IN_PROGRESS',
      priority: 'HIGH',
    },
    {
      id: 'demo-task-4',
      title: '开发任务看板',
      description: '实现拖拽式任务看板，支持状态变更',
      status: 'PENDING',
      priority: 'MEDIUM',
    },
    {
      id: 'demo-task-5',
      title: '数据可视化',
      description: '使用图表展示任务统计和团队效率',
      status: 'PENDING',
      priority: 'MEDIUM',
    },
  ]

  for (const taskData of tasks) {
    await prisma.task.upsert({
      where: { id: taskData.id },
      update: {},
      create: {
        ...taskData,
        projectId: project.id,
        creatorId: demoUser.id,
        assigneeId: demoUser.id,
      },
    })
  }

  console.log('示例任务创建成功，共', tasks.length, '个任务')

  console.log('\n演示数据初始化完成！')
  console.log('演示账号: demo@example.com / 123456')
}

main()
  .catch((e) => {
    console.error('初始化失败:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
