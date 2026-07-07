import Redis from 'ioredis';
import { logger } from '../utils/logger';

// 检查是否启用Redis
const isRedisEnabled = process.env.REDIS_URL && process.env.REDIS_URL !== '';

// Redis客户端配置
let redisClient: Redis | null = null;

if (isRedisEnabled) {
  redisClient = new Redis(process.env.REDIS_URL!, {
    retryStrategy: (times) => {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
  });

  // 连接事件监听
  redisClient.on('connect', () => {
    logger.info('✅ Redis连接成功');
  });

  redisClient.on('error', (error) => {
    logger.error('❌ Redis连接错误:', error);
  });

  redisClient.on('reconnecting', () => {
    logger.warn('🔄 Redis重新连接中...');
  });
} else {
  logger.info('ℹ️ Redis未启用，使用内存缓存');
}

// 内存缓存（开发环境备用）
const memoryCache = new Map<string, { value: string; expiresAt: number }>();

// 缓存工具函数
export const cacheUtils = {
  // 设置缓存
  async set(key: string, value: unknown, ttl: number = 3600): Promise<void> {
    const serialized = JSON.stringify(value);
    
    if (redisClient) {
      await redisClient.setex(key, ttl, serialized);
    } else {
      // 使用内存缓存
      memoryCache.set(key, {
        value: serialized,
        expiresAt: Date.now() + ttl * 1000,
      });
    }
  },

  // 获取缓存
  async get<T>(key: string): Promise<T | null> {
    if (redisClient) {
      const value = await redisClient.get(key);
      if (!value) return null;
      return JSON.parse(value) as T;
    } else {
      // 使用内存缓存
      const item = memoryCache.get(key);
      if (!item) return null;
      if (Date.now() > item.expiresAt) {
        memoryCache.delete(key);
        return null;
      }
      return JSON.parse(item.value) as T;
    }
  },

  // 删除缓存
  async del(key: string): Promise<void> {
    if (redisClient) {
      await redisClient.del(key);
    } else {
      memoryCache.delete(key);
    }
  },

  // 删除匹配模式的缓存
  async delPattern(pattern: string): Promise<void> {
    if (redisClient) {
      const keys = await redisClient.keys(pattern);
      if (keys.length > 0) {
        await redisClient.del(...keys);
      }
    } else {
      // 内存缓存：遍历删除匹配的key
      const regex = new RegExp(pattern.replace('*', '.*'));
      for (const key of memoryCache.keys()) {
        if (regex.test(key)) {
          memoryCache.delete(key);
        }
      }
    }
  },

  // 检查是否存在
  async exists(key: string): Promise<boolean> {
    if (redisClient) {
      const result = await redisClient.exists(key);
      return result === 1;
    } else {
      const item = memoryCache.get(key);
      if (!item) return false;
      if (Date.now() > item.expiresAt) {
        memoryCache.delete(key);
        return false;
      }
      return true;
    }
  },

  // 设置过期时间
  async expire(key: string, seconds: number): Promise<void> {
    if (redisClient) {
      await redisClient.expire(key, seconds);
    } else {
      const item = memoryCache.get(key);
      if (item) {
        item.expiresAt = Date.now() + seconds * 1000;
      }
    }
  },

  // 获取剩余过期时间
  async ttl(key: string): Promise<number> {
    if (redisClient) {
      return await redisClient.ttl(key);
    } else {
      const item = memoryCache.get(key);
      if (!item) return -2;
      const ttl = Math.floor((item.expiresAt - Date.now()) / 1000);
      return ttl > 0 ? ttl : -1;
    }
  },

  // 递增
  async incr(key: string): Promise<number> {
    if (redisClient) {
      return await redisClient.incr(key);
    } else {
      const current = parseInt(memoryCache.get(key)?.value || '0');
      const newValue = current + 1;
      memoryCache.set(key, {
        value: String(newValue),
        expiresAt: Date.now() + 3600 * 1000,
      });
      return newValue;
    }
  },

  // 递减
  async decr(key: string): Promise<number> {
    if (redisClient) {
      return await redisClient.decr(key);
    } else {
      const current = parseInt(memoryCache.get(key)?.value || '0');
      const newValue = current - 1;
      memoryCache.set(key, {
        value: String(newValue),
        expiresAt: Date.now() + 3600 * 1000,
      });
      return newValue;
    }
  },

  // 哈希表操作
  hset: async (key: string, field: string, value: unknown): Promise<void> => {
    if (redisClient) {
      await redisClient.hset(key, field, JSON.stringify(value));
    } else {
      // 内存缓存简化实现
      const hashKey = `${key}:${field}`;
      memoryCache.set(hashKey, {
        value: JSON.stringify(value),
        expiresAt: Date.now() + 3600 * 1000,
      });
    }
  },

  hget: async <T>(key: string, field: string): Promise<T | null> => {
    if (redisClient) {
      const value = await redisClient.hget(key, field);
      if (!value) return null;
      return JSON.parse(value) as T;
    } else {
      const hashKey = `${key}:${field}`;
      const item = memoryCache.get(hashKey);
      if (!item) return null;
      return JSON.parse(item.value) as T;
    }
  },

  hdel: async (key: string, field: string): Promise<void> => {
    if (redisClient) {
      await redisClient.hdel(key, field);
    } else {
      const hashKey = `${key}:${field}`;
      memoryCache.delete(hashKey);
    }
  },

  hgetall: async <T>(key: string): Promise<Record<string, T>> => {
    if (redisClient) {
      const values = await redisClient.hgetall(key);
      const result: Record<string, T> = {};
      for (const [field, value] of Object.entries(values)) {
        result[field] = JSON.parse(value) as T;
      }
      return result;
    } else {
      // 内存缓存简化实现
      const result: Record<string, T> = {};
      const prefix = `${key}:`;
      for (const [k, v] of memoryCache.entries()) {
        if (k.startsWith(prefix)) {
          const field = k.slice(prefix.length);
          result[field] = JSON.parse(v.value) as T;
        }
      }
      return result;
    }
  },

  // 列表操作
  lpush: async (key: string, value: unknown): Promise<void> => {
    if (redisClient) {
      await redisClient.lpush(key, JSON.stringify(value));
    }
  },

  rpush: async (key: string, value: unknown): Promise<void> => {
    if (redisClient) {
      await redisClient.rpush(key, JSON.stringify(value));
    }
  },

  lrange: async <T>(key: string, start: number, stop: number): Promise<T[]> => {
    if (redisClient) {
      const values = await redisClient.lrange(key, start, stop);
      return values.map(v => JSON.parse(v) as T);
    }
    return [];
  },

  ltrim: async (key: string, start: number, stop: number): Promise<void> => {
    if (redisClient) {
      await redisClient.ltrim(key, start, stop);
    }
  },

  // 集合操作
  sadd: async (key: string, member: string): Promise<void> => {
    if (redisClient) {
      await redisClient.sadd(key, member);
    }
  },

  srem: async (key: string, member: string): Promise<void> => {
    if (redisClient) {
      await redisClient.srem(key, member);
    }
  },

  sismember: async (key: string, member: string): Promise<boolean> => {
    if (redisClient) {
      const result = await redisClient.sismember(key, member);
      return result === 1;
    }
    return false;
  },

  smembers: async (key: string): Promise<string[]> => {
    if (redisClient) {
      return await redisClient.smembers(key);
    }
    return [];
  },
};

export { redisClient as redis };
