import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { getChatSessions, createChatSession, getChatHistory, sendMessage, sendMessageStream } from '@/api/chat'
import type { ChatSession, ChatMessage, AskRequest } from '@/types/chat'

export const useChatStore = defineStore('chat', () => {
  // State - 初始化为空数组
  const sessions = ref<ChatSession[]>([])
  const currentSession = ref<ChatSession | null>(null)
  const messages = ref<ChatMessage[]>([])
  const loading = ref(false)
  const streaming = ref(false)
  
  // Getters
  const currentSessionId = computed(() => currentSession.value?.id || '')
  const hasCurrentSession = computed(() => !!currentSession.value)
  
  // Actions
  const fetchSessions = async () => {
    try {
      const res = await getChatSessions()
      // 确保返回的是数组
      sessions.value = Array.isArray(res) ? res : (res.data || [])
      return res
    } catch (error) {
      console.error('获取会话列表失败:', error)
      sessions.value = []
      throw error
    }
  }
  
  const createSession = async (data: { title?: string; knowledge_base_id?: string }) => {
    const res = await createChatSession(data)
    if (res) {
      sessions.value.unshift(res)
      currentSession.value = res
      messages.value = []
    }
    return res
  }
  
  const setCurrentSession = async (session: ChatSession) => {
    currentSession.value = session
    if (session.id) {
      await fetchMessages(session.id)
    }
  }
  
  const fetchMessages = async (sessionId: string) => {
    try {
      const res = await getChatHistory(sessionId)
      messages.value = res.messages || []
      return res
    } catch (error) {
      console.error('获取消息失败:', error)
      messages.value = []
      throw error
    }
  }
  
  const sendQuestion = async (question: string, knowledgeBaseId?: string) => {
    loading.value = true
    try {
      const params: AskRequest = {
        question,
        knowledge_base_id: knowledgeBaseId
      }
      
      if (currentSession.value?.id) {
        params.session_id = currentSession.value.id
      }
      
      const res = await sendMessage(params)
      
      // 更新当前会话
      if (res.session_id && !currentSession.value) {
        currentSession.value = {
          id: res.session_id,
          title: question.slice(0, 50),
          created_at: new Date().toISOString()
        } as ChatSession
      }
      
      return res
    } finally {
      loading.value = false
    }
  }
  
  const sendQuestionStream = async (
    question: string,
    knowledgeBaseId: string | undefined,
    onChunk: (chunk: any) => void
  ) => {
    streaming.value = true
    try {
      const params: AskRequest = {
        question,
        knowledge_base_id: knowledgeBaseId
      }
      
      if (currentSession.value?.id) {
        params.session_id = currentSession.value.id
      }
      
      await sendMessageStream(params, onChunk)
    } finally {
      streaming.value = false
    }
  }
  
  const clearCurrentSession = () => {
    currentSession.value = null
    messages.value = []
  }
  
  const deleteSession = (sessionId: string) => {
    sessions.value = sessions.value.filter(s => s.id !== sessionId)
    if (currentSession.value?.id === sessionId) {
      clearCurrentSession()
    }
  }
  
  const renameSession = (sessionId: string, newTitle: string) => {
    const session = sessions.value.find(s => s.id === sessionId)
    if (session) {
      session.title = newTitle
    }
    if (currentSession.value?.id === sessionId) {
      currentSession.value.title = newTitle
    }
  }
  
  return {
    sessions,
    currentSession,
    messages,
    loading,
    streaming,
    currentSessionId,
    hasCurrentSession,
    fetchSessions,
    createSession,
    setCurrentSession,
    fetchMessages,
    sendQuestion,
    sendQuestionStream,
    clearCurrentSession,
    deleteSession,
    renameSession
  }
})
