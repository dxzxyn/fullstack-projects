import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '@/stores/user'
import NProgress from 'nprogress'
import 'nprogress/nprogress.css'

// 配置NProgress
NProgress.configure({ showSpinner: false })

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'Login',
      component: () => import('@/views/login/index.vue'),
      meta: { public: true, title: '登录' }
    },
    {
      path: '/',
      name: 'Layout',
      component: () => import('@/layouts/MainLayout.vue'),
      redirect: '/dashboard',
      children: [
        {
          path: '/dashboard',
          name: 'Dashboard',
          component: () => import('@/views/dashboard/index.vue'),
          meta: { title: '首页', icon: 'HomeFilled' }
        },
        {
          path: '/chat',
          name: 'Chat',
          component: () => import('@/views/chat/index.vue'),
          meta: { title: '智能问答', icon: 'ChatDotRound' }
        },
        {
          path: '/knowledge-bases',
          name: 'KnowledgeBases',
          component: () => import('@/views/knowledge-base/index.vue'),
          meta: { title: '知识库管理', icon: 'Collection' }
        },
        {
          path: '/knowledge-bases/:id',
          name: 'KnowledgeBaseDetail',
          component: () => import('@/views/knowledge-base/detail.vue'),
          meta: { title: '知识库详情', hidden: true }
        },
        {
          path: '/documents',
          name: 'Documents',
          component: () => import('@/views/document/index.vue'),
          meta: { title: '文档管理', icon: 'Document' }
        },
        {
          path: '/history',
          name: 'History',
          component: () => import('@/views/history/index.vue'),
          meta: { title: '历史记录', icon: 'Clock' }
        },
        {
          path: '/system',
          name: 'System',
          component: () => import('@/views/system/index.vue'),
          meta: { title: '系统设置', icon: 'Setting', admin: true }
        },
        {
          path: '/profile',
          name: 'Profile',
          component: () => import('@/views/profile/index.vue'),
          meta: { title: '个人中心', hidden: true }
        }
      ]
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'NotFound',
      component: () => import('@/views/error/404.vue'),
      meta: { public: true, title: '页面不存在' }
    }
  ]
})

// 路由守卫
router.beforeEach(async (to, from, next) => {
  NProgress.start()
  
  // 设置页面标题
  document.title = to.meta.title ? `${to.meta.title} - 企业级RAG系统` : '企业级RAG系统'
  
  const userStore = useUserStore()
  
  // 公开页面直接通过
  if (to.meta.public) {
    next()
    return
  }
  
  // 检查登录状态
  if (!userStore.token) {
    next('/login')
    return
  }
  
  // 检查管理员权限
  if (to.meta.admin && !userStore.isAdmin) {
    next('/dashboard')
    return
  }
  
  // 获取用户信息（如果还没有）
  if (!userStore.userInfo) {
    try {
      await userStore.getUserInfoAction()
    } catch (error) {
      userStore.logout()
      next('/login')
      return
    }
  }
  
  next()
})

router.afterEach(() => {
  NProgress.done()
})

export default router
