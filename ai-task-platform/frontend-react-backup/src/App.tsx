import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { useAuthStore } from './store/authStore'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import TaskBoard from './pages/TaskBoard'
import TaskDetail from './pages/TaskDetail'
import TaskCreate from './pages/TaskCreate'
import Projects from './pages/Projects'
import Login from './pages/Login'
import Register from './pages/Register'
import Profile from './pages/Profile'
import AIAssistant from './pages/AIAssistant'
import Workflow from './pages/Workflow'

// 路由守卫组件
const PrivateRoute = ({ children }: { children: React.ReactNode | React.ReactNode[] }) => {
  const { isAuthenticated, isLoading } = useAuthStore()
  
  // 等待认证初始化完成
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }
  
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />
}

// 公开路由（已登录用户重定向到首页）
const PublicRoute = ({ children }: { children: React.ReactNode | React.ReactNode[] }) => {
  const { isAuthenticated, isLoading } = useAuthStore()
  
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }
  
  return !isAuthenticated ? <>{children}</> : <Navigate to="/" replace />
}

function App() {
  const { initializeAuth } = useAuthStore()
  
  useEffect(() => {
    initializeAuth()
  }, [])

  return (
    <Routes>
      {/* 公开路由 */}
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicRoute>
            <Register />
          </PublicRoute>
        }
      />
      
      {/* 受保护路由 */}
      <Route
        path="/"
        element={
          <PrivateRoute>
            <Layout />
          </PrivateRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="tasks" element={<TaskBoard />} />
        <Route path="tasks/new" element={<TaskCreate />} />
        <Route path="tasks/:id" element={<TaskDetail />} />
        <Route path="projects" element={<Projects />} />
        <Route path="ai-assistant" element={<AIAssistant />} />
        <Route path="workflow" element={<Workflow />} />
        <Route path="profile" element={<Profile />} />
      </Route>
      
      {/* 404重定向 */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
