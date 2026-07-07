import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { body, validationResult } from 'express-validator';
import { prisma } from '../config/database';
import { generateToken } from '../middleware/auth';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { cacheUtils } from '../config/redis';
import { logger } from '../utils/logger';

const router = Router();

// 注册验证规则
const registerValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('请输入有效的邮箱地址'),
  body('username')
    .trim()
    .isLength({ min: 3, max: 20 })
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('用户名必须是3-20个字符，只能包含字母、数字和下划线'),
  body('password')
    .isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('密码至少8位，必须包含大小写字母和数字'),
];

// 登录验证规则
const loginValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('请输入有效的邮箱地址'),
  body('password')
    .notEmpty()
    .withMessage('密码不能为空'),
];

// 注册接口
router.post(
  '/register',
  registerValidation,
  asyncHandler(async (req, res) => {
    // 验证输入
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(
        errors.array().map(e => e.msg).join(', '),
        400
      );
    }

    const { email, username, password } = req.body;

    // 检查邮箱是否已存在
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { username }],
      },
    });

    if (existingUser) {
      throw new AppError(
        existingUser.email === email ? '该邮箱已被注册' : '该用户名已被使用',
        409
      );
    }

    // 加密密码
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // 创建用户
    const user = await prisma.user.create({
      data: {
        email,
        username,
        password: hashedPassword,
      },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        createdAt: true,
      },
    });

    // 生成token
    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    logger.info(`新用户注册: ${email}`);

    res.status(201).json({
      status: 'success',
      message: '注册成功',
      data: {
        user,
        token,
      },
    });
  })
);

// 登录接口
router.post(
  '/login',
  loginValidation,
  asyncHandler(async (req, res) => {
    // 验证输入
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(
        errors.array().map(e => e.msg).join(', '),
        400
      );
    }

    const { email, password } = req.body;

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new AppError('邮箱或密码错误', 401);
    }

    // 检查用户状态
    if (user.status !== 'ACTIVE') {
      throw new AppError('账号已被禁用，请联系管理员', 403);
    }

    // 验证密码
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new AppError('邮箱或密码错误', 401);
    }

    // 生成token
    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    // 更新最后登录时间（异步，不阻塞响应）
    prisma.user.update({
      where: { id: user.id },
      data: { updatedAt: new Date() },
    }).catch(err => logger.error('更新登录时间失败:', err));

    logger.info(`用户登录: ${email}`);

    res.json({
      status: 'success',
      message: '登录成功',
      data: {
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          role: user.role,
          avatar: user.avatar,
        },
        token,
      },
    });
  })
);

// 登出接口
router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    // 在实际应用中，可以将token加入黑名单
    // 这里简化处理，仅返回成功响应
    
    res.json({
      status: 'success',
      message: '登出成功',
    });
  })
);

// 刷新token接口
router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    // 这里应该验证refresh token
    // 简化实现，实际项目中应该使用refresh token机制
    
    res.json({
      status: 'success',
      message: 'token刷新成功',
    });
  })
);

export default router;
