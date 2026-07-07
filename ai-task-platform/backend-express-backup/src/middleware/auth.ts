import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/database';
import { AppError, asyncHandler } from './errorHandler';
import { cacheUtils } from '../config/redis';

// JWT Payload 接口
interface JWTPayload {
  userId: string;
  email: string;
  role: string;
  iat: number;
  exp: number;
}

// 扩展Express Request类型
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
      };
    }
  }
}

// 认证中间件
export const authenticate = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
  // 1. 获取token
  let token: string | undefined;
  
  if (req.headers.authorization?.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    throw new AppError('请先登录', 401);
  }

  // 2. 验证token
  const decoded = jwt.verify(token, process.env.JWT_SECRET!) as JWTPayload;

  // 3. 检查用户是否仍然存在
  const cachedUser = await cacheUtils.get<{ id: string; email: string; role: string; status: string }>(`user:${decoded.userId}`);
  
  let user;
  if (cachedUser) {
    user = cachedUser;
  } else {
    user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, email: true, role: true, status: true }
    });
    
    if (user) {
      // 缓存用户信息（5分钟）
      await cacheUtils.set(`user:${user.id}`, user, 300);
    }
  }

  if (!user) {
    throw new AppError('用户不存在', 401);
  }

  // 4. 检查用户状态
  if (user.status !== 'ACTIVE') {
    throw new AppError('账号已被禁用', 403);
  }

  // 5. 将用户信息附加到请求对象
  req.user = {
    id: user.id,
    email: user.email,
    role: user.role,
  };

  next();
});

// 可选认证中间件（不强制要求登录，但如果有token会解析）
export const optionalAuth = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.startsWith('Bearer') 
    ? req.headers.authorization.split(' ')[1] 
    : null;

  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as JWTPayload;
      
      const cachedUser = await cacheUtils.get<{ id: string; email: string; role: string; status: string }>(`user:${decoded.userId}`);
      
      let user;
      if (cachedUser) {
        user = cachedUser;
      } else {
        user = await prisma.user.findUnique({
          where: { id: decoded.userId },
          select: { id: true, email: true, role: true, status: true }
        });
      }

      if (user && user.status === 'ACTIVE') {
        req.user = {
          id: user.id,
          email: user.email,
          role: user.role,
        };
      }
    } catch (error) {
      // Token无效，继续执行但不设置用户
    }
  }

  next();
});

// 角色权限检查中间件
export const authorize = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      throw new AppError('请先登录', 401);
    }

    if (!roles.includes(req.user.role)) {
      throw new AppError('权限不足', 403);
    }

    next();
  };
};

// 项目成员权限检查
export const checkProjectAccess = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    throw new AppError('请先登录', 401);
  }

  const { projectId } = req.params;
  
  if (!projectId) {
    throw new AppError('项目ID不能为空', 400);
  }

  // 检查缓存
  const cacheKey = `project:access:${req.user.id}:${projectId}`;
  const cachedAccess = await cacheUtils.get<{ hasAccess: boolean; role: string }>(cacheKey);
  
  if (cachedAccess) {
    if (!cachedAccess.hasAccess) {
      throw new AppError('没有访问该项目的权限', 403);
    }
    // 将角色信息附加到请求
    (req as { projectRole?: string }).projectRole = cachedAccess.role;
    return next();
  }

  // 查询数据库
  const membership = await prisma.projectMember.findUnique({
    where: {
      userId_projectId: {
        userId: req.user.id,
        projectId: projectId,
      },
    },
  });

  if (!membership) {
    // 缓存无权限结果（1分钟）
    await cacheUtils.set(cacheKey, { hasAccess: false, role: null }, 60);
    throw new AppError('没有访问该项目的权限', 403);
  }

  // 缓存权限结果（10分钟）
  await cacheUtils.set(cacheKey, { hasAccess: true, role: membership.role }, 600);
  
  // 将角色信息附加到请求
  (req as { projectRole?: string }).projectRole = membership.role;

  next();
});

// 生成JWT token
export const generateToken = (payload: { userId: string; email: string; role: string }): string => {
  return jwt.sign(
    { userId: payload.userId, email: payload.email, role: payload.role },
    process.env.JWT_SECRET || 'default-secret',
    { expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as any }
  );
};
