import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { Prisma } from '@prisma/client';

// 自定义错误类
export class AppError extends Error {
  statusCode: number;
  isOperational: boolean;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

// 错误响应接口
interface ErrorResponse {
  status: string;
  message: string;
  stack?: string;
  errors?: unknown[];
}

// Prisma错误处理
const handlePrismaError = (error: Prisma.PrismaClientKnownRequestError): AppError => {
  switch (error.code) {
    case 'P2002':
      // 唯一约束冲突
      const target = error.meta?.target as string[];
      return new AppError(
        `${target?.join(', ')} 已存在`,
        409
      );
    case 'P2025':
      // 记录不存在
      return new AppError('请求的资源不存在', 404);
    case 'P2003':
      // 外键约束失败
      return new AppError('关联的资源不存在', 400);
    case 'P2014':
      // 关系冲突
      return new AppError('数据关系冲突', 400);
    default:
      return new AppError('数据库操作失败', 500);
  }
};

// JWT错误处理
const handleJWTError = (): AppError => {
  return new AppError('无效的token，请重新登录', 401);
};

const handleJWTExpiredError = (): AppError => {
  return new AppError('token已过期，请重新登录', 401);
};

// 验证错误处理
const handleValidationError = (error: { errors: Record<string, { message: string }> }): AppError => {
  const messages = Object.values(error.errors).map(val => val.message);
  return new AppError(`输入验证失败: ${messages.join(', ')}`, 400);
};

// 全局错误处理中间件
export const errorHandler = (
  err: Error | AppError | Prisma.PrismaClientKnownRequestError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  let error = { ...err } as AppError;
  error.message = err.message;

  // 记录错误日志
  logger.error({
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    user: (req as { user?: { id: string } }).user?.id,
  });

  // 处理不同类型的错误
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    error = handlePrismaError(err);
  }

  if (err.name === 'JsonWebTokenError') {
    error = handleJWTError();
  }

  if (err.name === 'TokenExpiredError') {
    error = handleJWTExpiredError();
  }

  if (err.name === 'ValidationError') {
    error = handleValidationError(err as unknown as { errors: Record<string, { message: string }> });
  }

  // 构建错误响应
  const errorResponse: ErrorResponse = {
    status: 'error',
    message: error.message || '服务器内部错误',
  };

  // 开发环境下返回堆栈信息
  if (process.env.NODE_ENV === 'development') {
    errorResponse.stack = err.stack;
  }

  // 发送响应
  res.status(error.statusCode || 500).json(errorResponse);
};

// 异步错误处理包装器
export const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// 404错误处理
export const notFound = (req: Request, res: Response, next: NextFunction) => {
  const error = new AppError(`找不到路径: ${req.originalUrl}`, 404);
  next(error);
};
