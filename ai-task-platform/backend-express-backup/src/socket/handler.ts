import { Server, Socket } from 'socket.io';
import { logger } from '../utils/logger';

// 用户连接信息
interface UserConnection {
  userId: string;
  socketId: string;
  rooms: string[];
}

// 存储用户连接
const userConnections = new Map<string, UserConnection>();

export const socketHandler = (io: Server) => {
  io.on('connection', (socket: Socket) => {
    logger.info(`🔌 新客户端连接: ${socket.id}`);

    // 用户认证
    socket.on('auth', (data: { userId: string; token: string }) => {
      const { userId } = data;
      
      // 存储用户连接信息
      userConnections.set(socket.id, {
        userId,
        socketId: socket.id,
        rooms: [],
      });

      // 加入用户专属房间
      socket.join(`user:${userId}`);
      
      logger.info(`✅ 用户 ${userId} 认证成功`);
      socket.emit('auth:success', { message: '认证成功' });
    });

    // 加入项目房间
    socket.on('project:join', (data: { projectId: string }) => {
      const { projectId } = data;
      const room = `project:${projectId}`;
      socket.join(room);
      
      const connection = userConnections.get(socket.id);
      if (connection) {
        connection.rooms.push(room);
      }
      
      logger.info(`📁 Socket ${socket.id} 加入项目房间: ${projectId}`);
      socket.emit('project:joined', { projectId });
    });

    // 离开项目房间
    socket.on('project:leave', (data: { projectId: string }) => {
      const { projectId } = data;
      const room = `project:${projectId}`;
      socket.leave(room);
      
      const connection = userConnections.get(socket.id);
      if (connection) {
        connection.rooms = connection.rooms.filter(r => r !== room);
      }
      
      logger.info(`📁 Socket ${socket.id} 离开项目房间: ${projectId}`);
    });

    // 任务更新事件
    socket.on('task:update', (data: { taskId: string; updates: unknown }) => {
      const { taskId, updates } = data;
      
      // 广播给任务相关的房间
      socket.to(`task:${taskId}`).emit('task:updated', {
        taskId,
        updates,
        updatedBy: userConnections.get(socket.id)?.userId,
      });
      
      logger.debug(`📝 任务 ${taskId} 更新广播`);
    });

    // 任务创建事件
    socket.on('task:create', (data: { projectId: string; task: unknown }) => {
      const { projectId, task } = data;
      
      // 广播给项目房间的所有成员
      socket.to(`project:${projectId}`).emit('task:created', {
        task,
        createdBy: userConnections.get(socket.id)?.userId,
      });
      
      logger.debug(`➕ 项目 ${projectId} 新任务广播`);
    });

    // 用户正在输入
    socket.on('typing:start', (data: { taskId: string; userName: string }) => {
      const { taskId, userName } = data;
      socket.to(`task:${taskId}`).emit('user:typing', {
        taskId,
        userName,
        isTyping: true,
      });
    });

    socket.on('typing:stop', (data: { taskId: string; userName: string }) => {
      const { taskId, userName } = data;
      socket.to(`task:${taskId}`).emit('user:typing', {
        taskId,
        userName,
        isTyping: false,
      });
    });

    // 断开连接
    socket.on('disconnect', () => {
      const connection = userConnections.get(socket.id);
      if (connection) {
        logger.info(`❌ 用户 ${connection.userId} 断开连接`);
        userConnections.delete(socket.id);
      } else {
        logger.info(`❌ 客户端断开连接: ${socket.id}`);
      }
    });

    // 错误处理
    socket.on('error', (error) => {
      logger.error(`Socket ${socket.id} 错误:`, error);
    });
  });

  // 全局错误处理
  io.on('error', (error) => {
    logger.error('Socket.IO 服务器错误:', error);
  });
};

// 广播消息给特定项目
export const broadcastToProject = (io: Server, projectId: string, event: string, data: unknown) => {
  io.to(`project:${projectId}`).emit(event, data);
};

// 广播消息给特定任务
export const broadcastToTask = (io: Server, taskId: string, event: string, data: unknown) => {
  io.to(`task:${taskId}`).emit(event, data);
};

// 广播消息给特定用户
export const broadcastToUser = (io: Server, userId: string, event: string, data: unknown) => {
  io.to(`user:${userId}`).emit(event, data);
};
