import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { 
  getKnowledgeBases, 
  createKnowledgeBase, 
  updateKnowledgeBase, 
  deleteKnowledgeBase,
  getKnowledgeBaseDetail,
  searchKnowledgeBase
} from '@/api/knowledgeBase'
import type { KnowledgeBase, KnowledgeBaseCreate, KnowledgeBaseUpdate, SearchResult } from '@/types/knowledgeBase'

export const useKnowledgeBaseStore = defineStore('knowledgeBase', () => {
  // State
  const knowledgeBases = ref<KnowledgeBase[]>([])
  const currentKnowledgeBase = ref<KnowledgeBase | null>(null)
  const loading = ref(false)
  const searchResults = ref<SearchResult[]>([])
  const searchLoading = ref(false)
  
  // Getters
  const totalCount = computed(() => knowledgeBases.value.length)
  const publicCount = computed(() => knowledgeBases.value.filter(kb => kb.is_public).length)
  
  // Actions
  const fetchKnowledgeBases = async (params?: { mine_only?: boolean; skip?: number; limit?: number }) => {
    loading.value = true
    try {
      const res = await getKnowledgeBases(params)
      // 后端直接返回数组
      knowledgeBases.value = Array.isArray(res) ? res : (res.items || res.data || [])
      return res
    } finally {
      loading.value = false
    }
  }
  
  const fetchKnowledgeBaseDetail = async (id: string) => {
    loading.value = true
    try {
      const res = await getKnowledgeBaseDetail(id)
      currentKnowledgeBase.value = res
      return res
    } finally {
      loading.value = false
    }
  }
  
  const createNewKnowledgeBase = async (data: KnowledgeBaseCreate) => {
    const res = await createKnowledgeBase(data)
    knowledgeBases.value.unshift(res)
    return res
  }
  
  const updateExistingKnowledgeBase = async (id: string, data: KnowledgeBaseUpdate) => {
    const res = await updateKnowledgeBase(id, data)
    const index = knowledgeBases.value.findIndex(kb => kb.id === id)
    if (index !== -1) {
      knowledgeBases.value[index] = res
    }
    if (currentKnowledgeBase.value?.id === id) {
      currentKnowledgeBase.value = res
    }
    return res
  }
  
  const removeKnowledgeBase = async (id: string) => {
    await deleteKnowledgeBase(id)
    knowledgeBases.value = knowledgeBases.value.filter(kb => kb.id !== id)
    if (currentKnowledgeBase.value?.id === id) {
      currentKnowledgeBase.value = null
    }
  }
  
  const search = async (kbId: string, query: string, topK: number = 5) => {
    searchLoading.value = true
    try {
      const res = await searchKnowledgeBase(kbId, { query, top_k: topK })
      searchResults.value = res.results
      return res
    } finally {
      searchLoading.value = false
    }
  }
  
  const setCurrentKnowledgeBase = (kb: KnowledgeBase | null) => {
    currentKnowledgeBase.value = kb
  }
  
  return {
    knowledgeBases,
    currentKnowledgeBase,
    loading,
    searchResults,
    searchLoading,
    totalCount,
    publicCount,
    fetchKnowledgeBases,
    fetchKnowledgeBaseDetail,
    createNewKnowledgeBase,
    updateExistingKnowledgeBase,
    removeKnowledgeBase,
    search,
    setCurrentKnowledgeBase
  }
})
