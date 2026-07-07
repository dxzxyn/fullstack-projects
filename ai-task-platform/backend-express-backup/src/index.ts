import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import { Server } from 'socket.io';

import { errorHandler } from './middleware/errorHandler';
import { logger } from './utils/logger';
import { prisma } from './config/database';
import { redis } from './config/redis';
import { socketHandler } from './socket/handler';
import { TaskExecutionEngine } from './services/taskExecutionEngine';
import { initAICodeGenWorker } from './services/aiGenerationQueue';

// 路由导入
import authRoutes from './routes/auth';
import userRoutes from './routes/user';
import projectRoutes from './routes/project';
import taskRoutes from './routes/task';
import aiRoutes from './routes/ai';
import dashboardRoutes from './routes/dashboard';
import notificationRoutes from './routes/notification';
import codeRoutes from './routes/code';
import workflowRoutes from './routes/workflow';

const app = express();
const httpServer = createServer(app);
// 允许的CORS源列表
const allowedOrigins = ([
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:3000',
  process.env.FRONTEND_URL
].filter(Boolean)) as string[];

const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
    credentials: true
  }
});

const PORT = process.env.PORT || 3001;

// 安全中间件
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// CORS配置
app.use(cors({
  origin: function (origin, callback) {
    // 允许无来源的请求（如Postman）
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      logger.warn(`CORS拒绝访问: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// 请求日志
app.use(morgan('combined', { stream: { write: (message) => logger.info(message.trim()) } }));

// 速率限制 - 开发环境禁用或放宽
const isDev = process.env.NODE_ENV === 'development';

if (!isDev) {
  // 生产环境：启用速率限制
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15分钟
    max: 100, // 限制每个IP 100个请求
    message: { error: '请求过于频繁，请稍后再试' },
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api/', limiter);

  // AI接口特殊限制（更严格）
  const aiLimiter = rateLimit({
    windowMs: 60 * 1000, // 1分钟
    max: 10, // 每分钟最多10次AI请求
    message: { error: 'AI请求过于频繁，请稍后再试' }
  });
  app.use('/api/ai/', aiLimiter);
} else {
  // 开发环境：放宽限制
  const devLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1分钟
    max: 1000, // 每分钟1000个请求（非常宽松）
    message: { error: '请求过于频繁，请稍后再试' },
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api/', devLimiter);
}

// 解析中间件
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 健康检查 - 同时支持 /health 和 /api/health
app.get(['/health', '/api/health'], async (req, res) => {
  try {
    // 检查数据库连接
    await prisma.$queryRaw`SELECT 1`;
    
    // 检查Redis连接（如果启用）
    let redisStatus = 'disabled';
    try {
      if (redis?.status === 'ready') {
        await redis?.ping();
        redisStatus = 'connected';
      }
    } catch {
      redisStatus = 'disconnected';
    }
    
    // AI服务状态 - 使用模拟AI服务
    const aiStatus = {
      status: 'connected',
      type: 'mock',
      description: '模拟AI服务运行中'
    };
    
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        database: 'connected',
        redis: redisStatus,
        ai: aiStatus
      }
    });
  } catch (error) {
    logger.error('Health check failed:', error);
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Service unavailable'
    });
  }
});

// API路由
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/workflows', workflowRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/code', codeRoutes);

// Socket.io处理
socketHandler(io);

// 404处理
app.use((req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

// 全局错误处理
app.use(errorHandler);

// 启动服务器
httpServer.listen(PORT, () => {
  logger.info(`🚀 服务器运行在端口 ${PORT}`);
  logger.info(`📊 环境: ${process.env.NODE_ENV || 'development'}`);

  // 初始化任务执行引擎
  TaskExecutionEngine.init();
  TaskExecutionEngine.setSocketIO(io);
  logger.info('✅ 任务执行引擎已启动');

  // 初始化 AI 代码生成 Worker
  initAICodeGenWorker();
  logger.info('✅ AI 代码生成 Worker 已启动');
});

// 优雅关闭
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  
  httpServer.close(async () => {
    logger.info('HTTP server closed');
    
    // 关闭数据库连接
    await prisma.$disconnect();
    logger.info('Database connection closed');
    
    // 关闭Redis连接
    await redis?.quit();
    logger.info('Redis connection closed');
    
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');
  
  httpServer.close(async () => {
    logger.info('HTTP server closed');
    await prisma.$disconnect();
    await redis?.quit();
    process.exit(0);
  });
});

export { io };
