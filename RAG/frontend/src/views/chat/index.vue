<template>
  <div class="chat-container">
    <!-- 左侧会话列表 -->
    <div class="chat-sidebar" :class="{ collapsed: sidebarCollapsed }">
      <div class="sidebar-header">
        <el-button type="primary" class="new-chat-btn" @click="createNewChat">
          <el-icon><Plus /></el-icon>
          <span>新建会话</span>
        </el-button>
        <el-icon class="collapse-icon" @click="toggleSidebar">
          <Fold v-if="!sidebarCollapsed" />
          <Expand v-else />
        </el-icon>
      </div>
      
      <div class="session-list">
        <div
          v-for="session in (chatStore.sessions || [])"
          :key="session.id"
          class="session-item"
          :class="{ active: chatStore.currentSessionId === session.id }"
          @click="selectSession(session)"
        >
          <el-icon><ChatDotRound /></el-icon>
          <span class="session-title">{{ session.title || '未命名会话' }}</span>
          <el-dropdown trigger="click" @command="(cmd) => handleSessionCommand(cmd, session)">
            <el-icon class="more-icon" @click.stop><More /></el-icon>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="rename">重命名</el-dropdown-item>
                <el-dropdown-item command="delete" divided>删除</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </div>
    </div>
    
    <!-- 右侧聊天区域 -->
    <div class="chat-main">
      <!-- 知识库选择 -->
      <div class="chat-toolbar">
        <el-select
          v-model="selectedKnowledgeBase"
          placeholder="选择知识库（可选）"
          clearable
          style="width: 240px"
        >
          <el-option
            v-for="kb in (kbStore.knowledgeBases || [])"
            :key="kb.id"
            :label="kb.name"
            :value="kb.id"
          />
        </el-select>
        
        <el-tooltip content="清空对话" placement="top">
          <el-icon class="toolbar-icon" @click="clearChat"><Delete /></el-icon>
        </el-tooltip>
      </div>
      
      <!-- 消息列表 -->
      <div ref="messageContainer" class="message-list">
        <div v-if="messages.length === 0" class="empty-state">
          <el-icon :size="64" color="#dcdfe6"><ChatDotRound /></el-icon>
          <h3>开始新的对话</h3>
          <p>选择一个知识库或直接提问</p>
        </div>
        
        <template v-else>
          <div
            v-for="(message, index) in messages"
            :key="index"
            class="message-item"
            :class="message.role"
          >
            <div class="message-avatar">
              <el-avatar
                :size="40"
                :src="message.role === 'user' ? userAvatar : aiAvatar"
              >
                {{ message.role === 'user' ? 'U' : 'AI' }}
              </el-avatar>
            </div>
            
            <div class="message-content">
              <div class="message-header">
                <span class="message-author">
                  {{ message.role === 'user' ? userStore.username : 'AI助手' }}
                </span>
                <span class="message-time">{{ formatDateTime(message.created_at) }}</span>
              </div>
              
              <div class="message-body">
                <div v-if="message.role === 'assistant' && message.status === 'streaming'" class="streaming-content">
                  <span v-html="renderMarkdown(message.content)"></span>
                  <span class="cursor"></span>
                </div>
                <div v-else v-html="renderMarkdown(message.content)"></div>
              </div>
              
              <!-- 引用来源 -->
              <div v-if="message.retrieval_results?.length" class="message-sources">
                <div class="sources-title">参考来源：</div>
                <div class="sources-list">
                  <el-tag
                    v-for="(source, idx) in message.retrieval_results"
                    :key="idx"
                    size="small"
                    type="info"
                    class="source-tag"
                  >
                    {{ source.document_title }} (相似度: {{ (source.score * 100).toFixed(1) }}%)
                  </el-tag>
                </div>
              </div>
            </div>
          </div>
        </template>
        
        <!-- 加载状态 -->
        <div v-if="chatStore.loading" class="loading-indicator">
          <el-icon class="is-loading"><Loading /></el-icon>
          <span>AI正在思考...</span>
        </div>
      </div>
      
      <!-- 输入区域 -->
      <div class="chat-input-area">
        <div class="input-wrapper">
          <el-input
            v-model="inputMessage"
            type="textarea"
            :rows="3"
            placeholder="输入您的问题，按Enter发送，Shift+Enter换行..."
            resize="none"
            @keydown.enter.prevent="handleEnter"
          />
          <el-button
            type="primary"
            class="send-btn"
            :loading="chatStore.loading || chatStore.streaming"
            :disabled="!inputMessage.trim()"
            @click="sendMessage"
          >
            <el-icon><Promotion /></el-icon>
          </el-button>
        </div>
        <div class="input-tips">
          <el-icon><InfoFilled /></el-icon>
          <span>AI生成的内容仅供参考，请核实重要信息</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { useChatStore } from '@/stores/chat'
import { useKnowledgeBaseStore } from '@/stores/knowledgeBase'
import { formatDateTime } from '@/utils/format'
import { marked } from 'marked'
import hljs from 'highlight.js'
import 'highlight.js/styles/github.css'
import type { ChatSession, ChatMessage } from '@/types/chat'

const userStore = useUserStore()
const chatStore = useChatStore()
const kbStore = useKnowledgeBaseStore()

const sidebarCollapsed = ref(false)
const selectedKnowledgeBase = ref('')
const inputMessage = ref('')
const messageContainer = ref<HTMLElement>()

const userAvatar = ''
const aiAvatar = ''

const messages = computed(() => chatStore.messages)

// 配置marked
marked.setOptions({
  highlight: (code, lang) => {
    if (lang && hljs.getLanguage(lang)) {
      return hljs.highlight(code, { language: lang }).value
    }
    return hljs.highlightAuto(code).value
  },
  breaks: true
})

const renderMarkdown = (content: string) => {
  return marked.parse(content)
}

onMounted(async () => {
  await Promise.all([
    chatStore.fetchSessions(),
    kbStore.fetchKnowledgeBases()
  ])
})

const toggleSidebar = () => {
  sidebarCollapsed.value = !sidebarCollapsed.value
}

const createNewChat = () => {
  chatStore.clearCurrentSession()
  selectedKnowledgeBase.value = ''
}

const selectSession = (session: ChatSession) => {
  chatStore.setCurrentSession(session)
  selectedKnowledgeBase.value = session.knowledge_base_id || ''
}

const handleSessionCommand = async (command: string, session: ChatSession) => {
  if (command === 'delete') {
    try {
      await ElMessageBox.confirm('确定要删除这个会话吗？', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      })
      await chatStore.deleteChatSession(session.id)
      ElMessage.success('删除成功')
    } catch {
      // 取消删除
    }
  } else if (command === 'rename') {
    // TODO: 实现重命名功能
  }
}

const clearChat = () => {
  chatStore.clearCurrentSession()
  inputMessage.value = ''
}

const handleEnter = (e: KeyboardEvent) => {
  if (!e.shiftKey) {
    sendMessage()
  }
}

const scrollToBottom = async () => {
  await nextTick()
  if (messageContainer.value) {
    messageContainer.value.scrollTop = messageContainer.value.scrollHeight
  }
}

const sendMessage = async () => {
  const question = inputMessage.value.trim()
  if (!question || chatStore.loading || chatStore.streaming) return
  
  inputMessage.value = ''
  
  // 添加用户消息到列表
  const userMessage: ChatMessage = {
    id: 'temp-' + Date.now(),
    session_id: chatStore.currentSessionId || '',
    role: 'user',
    content: question,
    status: 'completed',
    prompt_tokens: 0,
    completion_tokens: 0,
    total_tokens: 0,
    created_at: new Date().toISOString()
  }
  chatStore.messages.push(userMessage)
  
  await scrollToBottom()
  
  // 创建助手消息占位
  const assistantMessage: ChatMessage = {
    id: 'temp-assistant-' + Date.now(),
    session_id: chatStore.currentSessionId || '',
    role: 'assistant',
    content: '',
    status: 'streaming',
    prompt_tokens: 0,
    completion_tokens: 0,
    total_tokens: 0,
    created_at: new Date().toISOString()
  }
  chatStore.messages.push(assistantMessage)
  
  try {
    await chatStore.sendQuestionStream(
      question,
      selectedKnowledgeBase.value || undefined,
      (chunk) => {
        if (chunk.type === 'content') {
          assistantMessage.content += chunk.data.content
          scrollToBottom()
        } else if (chunk.type === 'source') {
          if (!assistantMessage.retrieval_results) {
            assistantMessage.retrieval_results = []
          }
          assistantMessage.retrieval_results.push(chunk.data)
        } else if (chunk.type === 'complete') {
          assistantMessage.status = 'completed'
        }
      }
    )
  } catch (error: any) {
    ElMessage.error(error.message || '发送失败')
    assistantMessage.status = 'failed'
    assistantMessage.content = '抱歉，发生了错误，请稍后重试。'
  }
  
  await scrollToBottom()
}

watch(() => chatStore.messages.length, scrollToBottom)
</script>

<style lang="scss" scoped>
.chat-container {
  display: flex;
  height: calc(100vh - 140px);
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
  
  .chat-sidebar {
    width: 280px;
    background: #f5f7fa;
    border-right: 1px solid #e4e7ed;
    display: flex;
    flex-direction: column;
    transition: width 0.3s;
    
    &.collapsed {
      width: 60px;
      
      .session-title,
      .new-chat-btn span {
        display: none;
      }
    }
    
    .sidebar-header {
      padding: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid #e4e7ed;
      
      .new-chat-btn {
        flex: 1;
        margin-right: 8px;
      }
      
      .collapse-icon {
        cursor: pointer;
        color: #909399;
        
        &:hover {
          color: #409eff;
        }
      }
    }
    
    .session-list {
      flex: 1;
      overflow-y: auto;
      padding: 8px;
      
      .session-item {
        display: flex;
        align-items: center;
        padding: 12px;
        border-radius: 8px;
        cursor: pointer;
        margin-bottom: 4px;
        
        &:hover,
        &.active {
          background: #ecf5ff;
          color: #409eff;
        }
        
        .el-icon {
          margin-right: 8px;
        }
        
        .session-title {
          flex: 1;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        
        .more-icon {
          opacity: 0;
          
          &:hover {
            background: rgba(0, 0, 0, 0.1);
            border-radius: 4px;
          }
        }
        
        &:hover .more-icon {
          opacity: 1;
        }
      }
    }
  }
  
  .chat-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    
    .chat-toolbar {
      padding: 12px 20px;
      border-bottom: 1px solid #e4e7ed;
      display: flex;
      justify-content: space-between;
      align-items: center;
      
      .toolbar-icon {
        font-size: 20px;
        cursor: pointer;
        color: #909399;
        
        &:hover {
          color: #f56c6c;
        }
      }
    }
    
    .message-list {
      flex: 1;
      overflow-y: auto;
      padding: 20px;
      
      .empty-state {
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        color: #909399;
        
        h3 {
          margin: 16px 0 8px;
          color: #606266;
        }
      }
      
      .message-item {
        display: flex;
        margin-bottom: 20px;
        
        &.user {
          flex-direction: row-reverse;
          
          .message-content {
            margin-right: 12px;
            margin-left: 0;
            
            .message-body {
              background: #409eff;
              color: #fff;
            }
          }
        }
        
        .message-avatar {
          flex-shrink: 0;
        }
        
        .message-content {
          margin-left: 12px;
          max-width: 70%;
          
          .message-header {
            margin-bottom: 4px;
            
            .message-author {
              font-weight: 500;
              color: #303133;
              margin-right: 8px;
            }
            
            .message-time {
              font-size: 12px;
              color: #909399;
            }
          }
          
          .message-body {
            background: #f4f4f5;
            padding: 12px 16px;
            border-radius: 12px;
            line-height: 1.6;
            
            :deep(pre) {
              background: #282c34;
              padding: 12px;
              border-radius: 6px;
              overflow-x: auto;
              
              code {
                color: #abb2bf;
              }
            }
            
            :deep(p) {
              margin: 0 0 8px;
              
              &:last-child {
                margin-bottom: 0;
              }
            }
          }
          
          .message-sources {
            margin-top: 8px;
            
            .sources-title {
              font-size: 12px;
              color: #909399;
              margin-bottom: 4px;
            }
            
            .sources-list {
              display: flex;
              flex-wrap: wrap;
              gap: 4px;
            }
          }
        }
      }
      
      .loading-indicator {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        color: #909399;
        padding: 20px;
      }
    }
    
    .chat-input-area {
      padding: 16px 20px;
      border-top: 1px solid #e4e7ed;
      background: #fff;
      
      .input-wrapper {
        display: flex;
        gap: 12px;
        
        .el-textarea {
          flex: 1;
        }
        
        .send-btn {
          height: auto;
          padding: 0 24px;
        }
      }
      
      .input-tips {
        margin-top: 8px;
        font-size: 12px;
        color: #909399;
        display: flex;
        align-items: center;
        gap: 4px;
      }
    }
  }
}

.cursor {
  display: inline-block;
  width: 2px;
  height: 1em;
  background: #409eff;
  animation: blink 1s infinite;
  margin-left: 2px;
}

@keyframes blink {
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
}
</style>
