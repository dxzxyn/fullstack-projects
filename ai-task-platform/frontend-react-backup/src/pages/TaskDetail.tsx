import { useParams } from 'react-router-dom'
import React, { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { ArrowLeft, Calendar, User, Tag, AlertCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'

interface Task {
  id: string
  title: string
  description: string | null
  status: string
  priority: string
  dueDate: string | null
  creator: { username: string }
  assignee: { username: string } | null
}

// 模拟任务详情数据
const mockTaskDetails: Record<string, Task> = {
  'demo-task-1': {
    id: 'demo-task-1',
    title: '数据可视化',
    description: '实现项目数据的可视化展示，包括图表、统计面板等功能',
    status: 'TODO',
    priority: 'MEDIUM',
    dueDate: null,
    creator: { username: 'demo_user' },
    assignee: { username: 'demo_user' },
  },
  'demo-task-2': {
    id: 'demo-task-2',
    title: '开发任务看板',
    description: '开发任务管理看板，支持拖拽排序、状态变更等功能',
    status: 'TODO',
    priority: 'MEDIUM',
    dueDate: null,
    creator: { username: 'demo_user' },
    assignee: { username: 'demo_user' },
  },
  'demo-task-3': {
    id: 'demo-task-3',
    title: '集成AI任务分解',
    description: '集成AI智能助手，实现任务的自动分解和优先级推荐',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    dueDate: null,
    creator: { username: 'demo_user' },
    assignee: { username: 'demo_user' },
  },
  'demo-task-4': {
    id: 'demo-task-4',
    title: '开发用户认证模块',
    description: '实现用户注册、登录、JWT认证等功能',
    status: 'DONE',
    priority: 'HIGH',
    dueDate: null,
    creator: { username: 'demo_user' },
    assignee: { username: 'demo_user' },
  },
  'demo-task-5': {
    id: 'demo-task-5',
    title: '设计系统架构',
    description: '设计前后端分离的系统架构，确定技术栈选型',
    status: 'DONE',
    priority: 'HIGH',
    dueDate: null,
    creator: { username: 'demo_user' },
    assignee: { username: 'demo_user' },
  },
}

const TaskDetail = () => {
  const { id } = useParams<{ id: string }>()
  const [task, setTask] = useState<Task | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isOfflineMode, setIsOfflineMode] = useState(false)

  useEffect(() => {
    if (id) {
      fetchTask()
    }
  }, [id])

  const fetchTask = async () => {
    setError(null)
    setIsOfflineMode(false)
    
    try {
      const response = await api.get(`/tasks/${id}`)
      setTask(response.data.data)
    } catch (err: any) {
      console.error('获取任务详情失败:', err)
      
      // 检查是否是演示任务
      if (id && mockTaskDetails[id]) {
        setTask(mockTaskDetails[id])
        setIsOfflineMode(true)
        toast.info('演示模式：当前展示的是示例任务数据')
      } else if (err.response?.status === 404) {
        setError('任务不存在或已被删除')
      } else if (err.response?.status === 401) {
        setError('请先登录后查看任务详情')
      } else {
        setError('获取任务详情失败，请稍后重试')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'TODO': return 'bg-gray-100 text-gray-700'
      case 'IN_PROGRESS': return 'bg-blue-100 text-blue-700'
      case 'DONE': return 'bg-green-100 text-green-700'
      default: return 'bg-gray-100 text-gray-700'
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case 'TODO': return '待处理'
      case 'IN_PROGRESS': return '进行中'
      case 'DONE': return '已完成'
      default: return status
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'URGENT': return 'bg-red-100 text-red-700'
      case 'HIGH': return 'bg-orange-100 text-orange-700'
      case 'MEDIUM': return 'bg-yellow-100 text-yellow-700'
      case 'LOW': return 'bg-green-100 text-green-700'
      default: return 'bg-gray-100 text-gray-700'
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex items-center space-x-4">
          <Link to="/tasks" className="p-2 hover:bg-gray-100 rounded-lg">
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">任务详情</h1>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <p className="text-red-700 font-medium">{error}</p>
          <Link to="/tasks" className="text-blue-600 hover:underline mt-4 inline-block">
            返回任务列表
          </Link>
        </div>
      </div>
    )
  }

  if (!task) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">任务不存在</p>
        <Link to="/tasks" className="text-blue-600 hover:underline mt-2 inline-block">
          返回任务列表
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link to="/tasks" className="p-2 hover:bg-gray-100 rounded-lg">
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">任务详情</h1>
            {isOfflineMode && (
              <p className="text-sm text-yellow-600 mt-1">
                演示模式：当前展示的是示例任务数据
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">{task.title}</h2>
            <div className="flex items-center space-x-2">
              <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(task.status)}`}>
                {getStatusText(task.status)}
              </span>
              <span className={`px-2 py-1 text-xs font-medium rounded-full ${getPriorityColor(task.priority)}`}>
                {task.priority}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-medium text-gray-700 mb-2">描述</h3>
            <p className="text-gray-600">{task.description || '暂无描述'}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center space-x-2">
              <User className="w-5 h-5 text-gray-400" />
              <span className="text-sm text-gray-600">创建者: {task.creator.username}</span>
            </div>
            
            {task.assignee && (
              <div className="flex items-center space-x-2">
                <User className="w-5 h-5 text-gray-400" />
                <span className="text-sm text-gray-600">负责人: {task.assignee.username}</span>
              </div>
            )}
            
            {task.dueDate && (
              <div className="flex items-center space-x-2">
                <Calendar className="w-5 h-5 text-gray-400" />
                <span className="text-sm text-gray-600">
                  截止日期: {new Date(task.dueDate).toLocaleDateString()}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default TaskDetail
