import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Folder, Users, Code, FileCode, Play, Terminal, CheckCircle, AlertCircle, Clock, ChevronRight } from 'lucide-react'
import { api } from '../lib/api'
import toast from 'react-hot-toast'

interface Project {
  id: string
  name: string
  description: string | null
  status: string
  members: { user: { username: string } }[]
  _count: { tasks: number }
}

interface CodeProject {
  id: string
  name: string
  description: string | null
  language: string
  files: {
    id: string
    filename: string
    language: string
    description: string | null
  }[]
  _count: { files: number }
  createdAt: string
}

interface CodeExecution {
  id: string
  language: string
  success: boolean
  output: string
  error: string | null
  executionTime: number
  createdAt: string
  file: {
    filename: string
    codeProject: {
      name: string
    }
  } | null
}

const Projects = () => {
  const [projects, setProjects] = useState<Project[]>([])
  const [codeProjects, setCodeProjects] = useState<CodeProject[]>([])
  const [executions, setExecutions] = useState<CodeExecution[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'projects' | 'code' | 'executions'>('projects')
  const [selectedCodeProject, setSelectedCodeProject] = useState<CodeProject | null>(null)
  const [isOfflineMode, setIsOfflineMode] = useState(false)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      // 获取项目列表
      const projectsRes = await api.get('/projects')
      setProjects(projectsRes.data.data || [])

      // 获取代码项目
      const codeRes = await api.get('/code/projects')
      setCodeProjects(codeRes.data.data || [])

      // 获取执行历史
      const execRes = await api.get('/code/executions')
      setExecutions(execRes.data.data || [])
    } catch (error: any) {
      console.error('获取数据失败:', error)
      if (error.response?.status === 401) {
        setIsOfflineMode(true)
        // 使用模拟数据
        setCodeProjects([
          {
            id: 'demo-1',
            name: '用户认证模块',
            description: '登录注册功能实现',
            language: 'typescript',
            files: [
              { id: 'f1', filename: 'AuthService.ts', language: 'typescript', description: '认证服务' },
              { id: 'f2', filename: 'authMiddleware.ts', language: 'typescript', description: '认证中间件' }
            ],
            _count: { files: 2 },
            createdAt: new Date().toISOString()
          },
          {
            id: 'demo-2',
            name: '任务管理API',
            description: '任务CRUD接口',
            language: 'typescript',
            files: [
              { id: 'f3', filename: 'taskController.ts', language: 'typescript', description: '任务控制器' }
            ],
            _count: { files: 1 },
            createdAt: new Date().toISOString()
          }
        ])
        setExecutions([
          {
            id: 'exec-1',
            language: 'typescript',
            success: true,
            output: '✓ AuthService 测试通过\n✓ 登录功能正常\n✓ 注册功能正常',
            error: null,
            executionTime: 1250,
            createdAt: new Date(Date.now() - 3600000).toISOString(),
            file: {
              filename: 'AuthService.ts',
              codeProject: { name: '用户认证模块' }
            }
          },
          {
            id: 'exec-2',
            language: 'typescript',
            success: false,
            output: '',
            error: 'TypeError: Cannot read property of undefined',
            executionTime: 450,
            createdAt: new Date(Date.now() - 7200000).toISOString(),
            file: {
              filename: 'taskController.ts',
              codeProject: { name: '任务管理API' }
            }
          }
        ])
      }
    } finally {
      setIsLoading(false)
    }
  }

  const executeCodeFile = async (projectId: string, fileId: string) => {
    try {
      const response = await api.post(`/code/projects/${projectId}/execute/${fileId}`)
      const result = response.data.data

      if (result.success) {
        toast.success('✅ 代码执行成功！')
      } else {
        toast.error('❌ 代码执行失败')
      }

      // 刷新执行历史
      const execRes = await api.get('/code/executions')
      setExecutions(execRes.data.data || [])
    } catch (error) {
      console.error('执行代码失败:', error)
      toast.error('执行代码失败')
    }
  }

  // 部署项目
  const deployProject = async (projectId: string, projectName: string) => {
    const toastId = toast.loading('🚀 正在部署项目，请稍候...')

    try {
      // 1. 获取代码项目详情（包含完整代码内容）
      toast.loading('📄 读取代码文件...', { id: toastId })
      const codeProjectRes = await api.get(`/code/projects/${projectId}`)
      const codeProject = codeProjectRes.data.data

      if (!codeProject || !codeProject.files || codeProject.files.length === 0) {
        throw new Error('代码项目没有文件')
      }

      // 2. 初始化项目结构
      toast.loading('📁 初始化项目结构...', { id: toastId })
      await api.post('/projects/initialize', {
        projectId,
        projectName,
        type: 'node'
      })

      // 3. 写入代码文件到项目目录
      toast.loading('📝 写入代码文件...', { id: toastId })
      for (const file of codeProject.files) {
        await api.post(`/projects/${projectId}/files`, {
          path: file.filename,
          content: file.code
        })
      }

      // 4. 判断项目类型：网页项目（有 index.html）vs 脚本项目
      const hasHtml = codeProject.files.some((f: any) => f.filename.endsWith('.html'))

      if (hasHtml) {
        // 网页项目：创建静态文件服务器
        toast.loading('🌐 配置网页服务器...', { id: toastId })
        const staticServerJs = `const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  let filePath = req.url === '/' ? '/index.html' : req.url;
  filePath = path.join(__dirname, filePath);

  const ext = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<h1>404 - 文件未找到</h1>');
      } else {
        res.writeHead(500);
        res.end('Server Error: ' + err.code);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    }
  });
});

server.listen(PORT, () => {
  console.log('网页服务器运行在端口 ' + PORT);
});
`
        await api.post(`/projects/${projectId}/files`, {
          path: 'server.js',
          content: staticServerJs
        })
      } else {
        // 脚本项目：创建代码执行服务器（捕获 console 输出）
        const requireStatements = codeProject.files
          .filter((f: any) => f.filename.endsWith('.js'))
          .map((f: any) => `try { require('./${f.filename}'); } catch (err) { logs.push('[执行错误] ' + err.message); }`)
          .join('\n  ')

        const execServerJs = `const http = require('http');

const logs = [];
const originalLog = console.log;
console.log = function(...args) {
  logs.push(args.join(' '));
  originalLog.apply(console, args);
};

const originalError = console.error;
console.error = function(...args) {
  logs.push('[ERROR] ' + args.join(' '));
  originalError.apply(console, args);
};

// 运行所有 JS 代码文件
${requireStatements || '// 没有可执行的 JS 文件'}

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  const output = logs.length === 0
    ? '<p style="color:#999;font-style:italic;">暂无输出</p>'
    : '<pre style="background:#1e1e1e;color:#d4d4d4;padding:16px;border-radius:6px;overflow-x:auto;line-height:1.5;">' + logs.join('\\n').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</pre>';
  const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>执行结果</title><style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,monospace;padding:20px;background:#f5f5f5;}.container{max-width:900px;margin:0 auto;background:white;border-radius:8px;padding:24px;box-shadow:0 2px 8px rgba(0,0,0,0.1);}h1{margin-top:0;color:#333;}</style></head><body><div class="container"><h1>代码执行结果</h1>' + output + '</div></body></html>';
  res.end(html);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('Server running on port ' + PORT);
});
`
        await api.post(`/projects/${projectId}/files`, {
          path: 'server.js',
          content: execServerJs
        })
      }

      // 5. 覆盖 package.json（无外部依赖，dev 直接运行 server.js）
      const packageJson = {
        name: projectName,
        private: true,
        version: '0.0.0',
        scripts: {
          dev: 'node server.js',
          start: 'node server.js'
        }
      }
      await api.post(`/projects/${projectId}/files`, {
        path: 'package.json',
        content: JSON.stringify(packageJson, null, 2)
      })

      // 6. 安装依赖（无外部依赖，几乎瞬间完成）
      toast.loading('📦 检查依赖...', { id: toastId })
      const installRes = await api.post(`/projects/${projectId}/install`, {}, { timeout: 60000 })
      if (installRes.data.status !== 'success') {
        throw new Error(installRes.data.message || '依赖安装失败')
      }

      // 7. 部署并运行
      toast.loading('🚀 启动服务器...', { id: toastId })
      const deployRes = await api.post(`/projects/${projectId}/deploy`, {}, { timeout: 60000 })
      const { url } = deployRes.data.data

      toast.success(
        <div>
          <p>✅ 部署成功！</p>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:underline"
            onClick={(e) => {
              e.stopPropagation()
              window.open(url, '_blank')
            }}
          >
            点击访问: {url}
          </a>
        </div>,
        { id: toastId, duration: 10000 }
      )
    } catch (error: any) {
      console.error('部署失败:', error)
      toast.error(`❌ 部署失败: ${error.response?.data?.message || error.message}`, { id: toastId })
    }
  }

  const getLanguageIcon = (language: string) => {
    switch (language) {
      case 'typescript':
      case 'javascript':
        return <FileCode className="w-5 h-5 text-blue-500" />
      case 'python':
        return <Terminal className="w-5 h-5 text-yellow-500" />
      default:
        return <Code className="w-5 h-5 text-gray-500" />
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* 头部 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">项目管理</h1>
          {isOfflineMode && (
            <p className="text-sm text-yellow-600 mt-1">
              演示模式：展示示例数据
            </p>
          )}
        </div>
        <button className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
          <Plus className="w-5 h-5 mr-2" />
          新建项目
        </button>
      </div>

      {/* 标签切换 */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="flex border-b border-gray-200">
          <button
            onClick={() => setActiveTab('projects')}
            className={`flex-1 py-4 px-6 text-center font-medium transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'projects'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            <Folder className="w-5 h-5" />
            项目列表 ({projects.length})
          </button>
          <button
            onClick={() => setActiveTab('code')}
            className={`flex-1 py-4 px-6 text-center font-medium transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'code'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            <Code className="w-5 h-5" />
            代码项目 ({codeProjects.length})
          </button>
          <button
            onClick={() => setActiveTab('executions')}
            className={`flex-1 py-4 px-6 text-center font-medium transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'executions'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            <Terminal className="w-5 h-5" />
            执行历史 ({executions.length})
          </button>
        </div>

        <div className="p-6">
          {activeTab === 'projects' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {projects.length === 0 ? (
                <div className="col-span-full text-center py-12">
                  <Folder className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500 mb-4">暂无项目</p>
                  <button className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                    <Plus className="w-5 h-5 mr-2" />
                    创建第一个项目
                  </button>
                </div>
              ) : (
                projects.map((project) => (
                  <div
                    key={project.id}
                    className="bg-gray-50 rounded-xl p-6 hover:shadow-md transition-shadow border border-gray-200"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="p-3 bg-blue-100 rounded-lg">
                        <Folder className="w-6 h-6 text-blue-600" />
                      </div>
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                        project.status === 'ACTIVE'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}>
                        {project.status === 'ACTIVE' ? '进行中' : '已归档'}
                      </span>
                    </div>

                    <h3 className="text-lg font-semibold text-gray-900 mb-2">{project.name}</h3>
                    <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                      {project.description || '暂无描述'}
                    </p>

                    <div className="flex items-center justify-between text-sm text-gray-500">
                      <div className="flex items-center">
                        <Users className="w-4 h-4 mr-1" />
                        <span>{project.members.length} 成员</span>
                      </div>
                      <span>{project._count.tasks} 任务</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'code' && (
            <div className="space-y-6">
              {codeProjects.length === 0 ? (
                <div className="text-center py-12">
                  <Code className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500 mb-4">暂无代码项目</p>
                  <p className="text-sm text-gray-400">
                    在AI助手页面生成代码后会自动创建代码项目
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {codeProjects.map((project) => (
                    <div
                      key={project.id}
                      className="bg-gray-50 rounded-xl p-6 border border-gray-200"
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="p-3 bg-purple-100 rounded-lg">
                            {getLanguageIcon(project.language)}
                          </div>
                          <div>
                            <h3 className="text-lg font-semibold text-gray-900">{project.name}</h3>
                            <p className="text-sm text-gray-500">{project.language}</p>
                          </div>
                        </div>
                        <span className="text-xs text-gray-400">
                          {project._count.files} 文件
                        </span>
                      </div>

                      <p className="text-gray-600 text-sm mb-4">
                        {project.description || '暂无描述'}
                      </p>

                      <div className="space-y-2">
                        <p className="text-sm font-medium text-gray-700">文件列表:</p>
                        {project.files.map((file) => (
                          <div
                            key={file.id}
                            className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200"
                          >
                            <div className="flex items-center gap-2">
                              <FileCode className="w-4 h-4 text-gray-400" />
                              <div>
                                <p className="text-sm font-medium">{file.filename}</p>
                                <p className="text-xs text-gray-500">{file.description}</p>
                              </div>
                            </div>
                            <button
                              onClick={() => executeCodeFile(project.id, file.id)}
                              className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white text-xs rounded hover:bg-green-700 transition-colors"
                            >
                              <Play className="w-3 h-3" />
                              运行
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 pt-4 border-t border-gray-200 flex items-center justify-between">
                        <span className="text-xs text-gray-400">
                          创建于 {formatDate(project.createdAt)}
                        </span>
                        <button
                          onClick={() => deployProject(project.id, project.name)}
                          className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 transition-colors"
                        >
                          <Play className="w-3 h-3" />
                          部署并运行
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'executions' && (
            <div className="space-y-4">
              {executions.length === 0 ? (
                <div className="text-center py-12">
                  <Terminal className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">暂无执行记录</p>
                </div>
              ) : (
                executions.map((execution) => (
                  <div
                    key={execution.id}
                    className={`p-4 rounded-lg border ${
                      execution.success
                        ? 'bg-green-50 border-green-200'
                        : 'bg-red-50 border-red-200'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        {execution.success ? (
                          <CheckCircle className="w-5 h-5 text-green-600" />
                        ) : (
                          <AlertCircle className="w-5 h-5 text-red-600" />
                        )}
                        <div>
                          <p className="font-medium">
                            {execution.file?.filename || '未知文件'}
                            <span className="text-sm text-gray-500 ml-2">
                              ({execution.file?.codeProject?.name || '未知项目'})
                            </span>
                          </p>
                          <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {execution.executionTime}ms
                            </span>
                            <span>{formatDate(execution.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                      <span className={`px-2 py-1 text-xs rounded ${
                        execution.success
                          ? 'bg-green-100 text-green-700'
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {execution.success ? '成功' : '失败'}
                      </span>
                    </div>

                    {(execution.output || execution.error) && (
                      <div className="mt-3">
                        {execution.output && (
                          <pre className="text-xs bg-gray-800 text-gray-100 p-3 rounded overflow-x-auto">
                            {execution.output}
                          </pre>
                        )}
                        {execution.error && (
                          <pre className="text-xs bg-red-100 text-red-800 p-3 rounded overflow-x-auto mt-2">
                            {execution.error}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Projects
