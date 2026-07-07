<template>
  <div class="dashboard-container">
    <!-- 欢迎区域 -->
    <el-row :gutter="20" class="welcome-section">
      <el-col :span="24">
        <el-card class="welcome-card">
          <div class="welcome-content">
            <div class="welcome-text">
              <h2>欢迎回来，{{ userStore.username }}！</h2>
              <p>今天是 {{ currentDate }}，祝您工作愉快！</p>
            </div>
            <el-button type="primary" size="large" @click="goToChat">
              <el-icon><ChatDotRound /></el-icon>
              开始问答
            </el-button>
          </div>
        </el-card>
      </el-col>
    </el-row>
    
    <!-- 统计卡片 -->
    <el-row :gutter="20" class="stats-section">
      <el-col :xs="24" :sm="12" :lg="6">
        <el-card class="stat-card" shadow="hover">
          <div class="stat-item">
            <div class="stat-icon knowledge-base">
              <el-icon><Collection /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ kbStore.totalCount }}</div>
              <div class="stat-label">知识库</div>
            </div>
          </div>
        </el-card>
      </el-col>
      
      <el-col :xs="24" :sm="12" :lg="6">
        <el-card class="stat-card" shadow="hover">
          <div class="stat-item">
            <div class="stat-icon document">
              <el-icon><Document /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ documentCount }}</div>
              <div class="stat-label">文档数量</div>
            </div>
          </div>
        </el-card>
      </el-col>
      
      <el-col :xs="24" :sm="12" :lg="6">
        <el-card class="stat-card" shadow="hover">
          <div class="stat-item">
            <div class="stat-icon chat">
              <el-icon><ChatDotRound /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ (chatStore.sessions || []).length }}</div>
              <div class="stat-label">会话数量</div>
            </div>
          </div>
        </el-card>
      </el-col>
      
      <el-col :xs="24" :sm="12" :lg="6">
        <el-card class="stat-card" shadow="hover">
          <div class="stat-item">
            <div class="stat-icon question">
              <el-icon><QuestionFilled /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ questionCount }}</div>
              <div class="stat-label">提问次数</div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
    
    <!-- 快捷操作和最近活动 -->
    <el-row :gutter="20" class="content-section">
      <el-col :xs="24" :lg="12">
        <el-card class="quick-actions">
          <template #header>
            <div class="card-header">
              <span>快捷操作</span>
            </div>
          </template>
          
          <div class="action-list">
            <div class="action-item" @click="goToChat">
              <div class="action-icon primary">
                <el-icon><ChatDotRound /></el-icon>
              </div>
              <div class="action-info">
                <div class="action-title">智能问答</div>
                <div class="action-desc">基于知识库进行智能问答</div>
              </div>
              <el-icon class="action-arrow"><ArrowRight /></el-icon>
            </div>
            
            <div class="action-item" @click="goToKnowledgeBase">
              <div class="action-icon success">
                <el-icon><Collection /></el-icon>
              </div>
              <div class="action-info">
                <div class="action-title">知识库管理</div>
                <div class="action-desc">创建和管理知识库</div>
              </div>
              <el-icon class="action-arrow"><ArrowRight /></el-icon>
            </div>
            
            <div class="action-item" @click="goToDocuments">
              <div class="action-icon warning">
                <el-icon><Document /></el-icon>
              </div>
              <div class="action-info">
                <div class="action-title">文档管理</div>
                <div class="action-desc">上传和管理文档</div>
              </div>
              <el-icon class="action-arrow"><ArrowRight /></el-icon>
            </div>
            
            <div class="action-item" @click="goToHistory">
              <div class="action-icon info">
                <el-icon><Clock /></el-icon>
              </div>
              <div class="action-info">
                <div class="action-title">历史记录</div>
                <div class="action-desc">查看问答历史</div>
              </div>
              <el-icon class="action-arrow"><ArrowRight /></el-icon>
            </div>
          </div>
        </el-card>
      </el-col>
      
      <el-col :xs="24" :lg="12">
        <el-card class="recent-sessions">
          <template #header>
            <div class="card-header">
              <span>最近会话</span>
              <el-button text @click="goToHistory">查看全部</el-button>
            </div>
          </template>
          
          <div v-if="(chatStore.sessions || []).length > 0" class="session-list">
            <div
              v-for="session in recentSessions"
              :key="session.id"
              class="session-item"
              @click="continueSession(session)"
            >
              <div class="session-icon">
                <el-icon><ChatDotRound /></el-icon>
              </div>
              <div class="session-info">
                <div class="session-title">{{ session.title || '未命名会话' }}</div>
                <div class="session-time">{{ formatDateTime(session.created_at) }}</div>
              </div>
              <el-tag size="small" :type="session.is_active ? 'success' : 'info'">
                {{ session.is_active ? '活跃' : '已结束' }}
              </el-tag>
            </div>
          </div>
          
          <el-empty v-else description="暂无会话记录" />
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useKnowledgeBaseStore } from '@/stores/knowledgeBase'
import { useChatStore } from '@/stores/chat'
import { formatDateTime } from '@/utils/format'
import type { ChatSession } from '@/types/chat'

const router = useRouter()
const userStore = useUserStore()
const kbStore = useKnowledgeBaseStore()
const chatStore = useChatStore()

const currentDate = computed(() => {
  const date = new Date()
  const options: Intl.DateTimeFormatOptions = { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric',
    weekday: 'long'
  }
  return date.toLocaleDateString('zh-CN', options)
})

const documentCount = ref(0)
const questionCount = ref(0)

const recentSessions = computed(() => {
  return (chatStore.sessions || []).slice(0, 5)
})

onMounted(async () => {
  // 加载数据
  await Promise.all([
    kbStore.fetchKnowledgeBases(),
    chatStore.fetchSessions()
  ])
})

const goToChat = () => {
  chatStore.clearCurrentSession()
  router.push('/chat')
}

const goToKnowledgeBase = () => {
  router.push('/knowledge-bases')
}

const goToDocuments = () => {
  router.push('/documents')
}

const goToHistory = () => {
  router.push('/history')
}

const continueSession = (session: ChatSession) => {
  chatStore.setCurrentSession(session)
  router.push('/chat')
}
</script>

<style lang="scss" scoped>
.dashboard-container {
  .welcome-section {
    margin-bottom: 20px;
    
    .welcome-card {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: #fff;
      
      .welcome-content {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 10px 20px;
        
        .welcome-text {
          h2 {
            margin: 0 0 8px;
            font-size: 24px;
          }
          
          p {
            margin: 0;
            opacity: 0.9;
          }
        }
      }
    }
  }
  
  .stats-section {
    margin-bottom: 20px;
    
    .stat-card {
      margin-bottom: 20px;
      
      .stat-item {
        display: flex;
        align-items: center;
        
        .stat-icon {
          width: 60px;
          height: 60px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 28px;
          margin-right: 16px;
          
          &.knowledge-base {
            background-color: #ecf5ff;
            color: #409eff;
          }
          
          &.document {
            background-color: #f0f9eb;
            color: #67c23a;
          }
          
          &.chat {
            background-color: #fdf6ec;
            color: #e6a23c;
          }
          
          &.question {
            background-color: #f4f4f5;
            color: #909399;
          }
        }
        
        .stat-info {
          .stat-value {
            font-size: 28px;
            font-weight: bold;
            color: #303133;
            line-height: 1;
          }
          
          .stat-label {
            font-size: 14px;
            color: #909399;
            margin-top: 4px;
          }
        }
      }
    }
  }
  
  .content-section {
    .quick-actions {
      margin-bottom: 20px;
      
      .action-list {
        .action-item {
          display: flex;
          align-items: center;
          padding: 16px;
          border-radius: 8px;
          cursor: pointer;
          transition: background-color 0.3s;
          
          &:hover {
            background-color: #f5f7fa;
          }
          
          &:not(:last-child) {
            margin-bottom: 8px;
          }
          
          .action-icon {
            width: 48px;
            height: 48px;
            border-radius: 10px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 24px;
            margin-right: 16px;
            
            &.primary {
              background-color: #ecf5ff;
              color: #409eff;
            }
            
            &.success {
              background-color: #f0f9eb;
              color: #67c23a;
            }
            
            &.warning {
              background-color: #fdf6ec;
              color: #e6a23c;
            }
            
            &.info {
              background-color: #f4f4f5;
              color: #909399;
            }
          }
          
          .action-info {
            flex: 1;
            
            .action-title {
              font-size: 16px;
              font-weight: 500;
              color: #303133;
            }
            
            .action-desc {
              font-size: 13px;
              color: #909399;
              margin-top: 4px;
            }
          }
          
          .action-arrow {
            color: #c0c4cc;
          }
        }
      }
    }
    
    .recent-sessions {
      .card-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      
      .session-list {
        .session-item {
          display: flex;
          align-items: center;
          padding: 12px;
          border-radius: 8px;
          cursor: pointer;
          transition: background-color 0.3s;
          
          &:hover {
            background-color: #f5f7fa;
          }
          
          &:not(:last-child) {
            margin-bottom: 8px;
          }
          
          .session-icon {
            width: 40px;
            height: 40px;
            border-radius: 8px;
            background-color: #ecf5ff;
            color: #409eff;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 20px;
            margin-right: 12px;
          }
          
          .session-info {
            flex: 1;
            
            .session-title {
              font-size: 14px;
              color: #303133;
              font-weight: 500;
            }
            
            .session-time {
              font-size: 12px;
              color: #909399;
              margin-top: 4px;
            }
          }
        }
      }
    }
  }
}
</style>
