'use client';

import { use, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import Link from 'next/link';
import { ArrowLeft, Copy, Check, FileCode, Clock, Download, Eye } from 'lucide-react';
import { CodePreview } from '@/components/code-preview';

interface ProjectFile {
  id: string;
  filename: string;
  language: string;
  code: string;
  description: string;
  createdAt: string;
}

interface Project {
  id: string;
  name: string;
  description: string;
  language: string;
  createdAt: string;
  updatedAt: string;
  files: ProjectFile[];
}

export default function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<ProjectFile | null>(null);

  const { data: project, isLoading } = useQuery<Project>({
    queryKey: ['project-detail', id],
    queryFn: async () => {
      const res = await api.get(`/code/projects/${id}`);
      return res.data;
    },
    enabled: isAuthenticated && !!id,
  });

  const handleCopy = async (file: ProjectFile) => {
    try {
      await navigator.clipboard.writeText(file.code);
      setCopiedId(file.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // 复制失败静默处理
    }
  };

  const handleDownload = (file: ProjectFile) => {
    const blob = new Blob([file.code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadAll = () => {
    if (!project) return;
    project.files.forEach((file) => handleDownload(file));
  };

  if (authLoading) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center">
        <div className="text-gray-400">加载中...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-gray-300 text-lg">请先登录后查看项目</p>
          <Link
            href="/login"
            className="inline-block px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors"
          >
            去登录
          </Link>
        </div>
      </div>
    );
  }

  const activeFile = project?.files.find((f) => f.id === activeFileId) || project?.files[0];

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div className="max-w-7xl mx-auto p-8">
        {/* 顶部导航 */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <Link
              href="/my-projects"
              className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>返回列表</span>
            </Link>
          </div>
          {project && (
            <button
              onClick={handleDownloadAll}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm font-medium transition-colors"
            >
              <Download className="w-4 h-4" />
              下载全部文件
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="text-center py-12">
            <div className="inline-block w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-400 mt-4">加载项目详情...</p>
          </div>
        ) : !project ? (
          <div className="text-center py-12">
            <p className="text-gray-400">项目不存在或已被删除</p>
            <Link
              href="/my-projects"
              className="inline-block mt-4 px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors"
            >
              返回我的项目
            </Link>
          </div>
        ) : (
          <>
            {/* 项目信息 */}
            <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 mb-6">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-2xl font-bold text-white">{project.name}</h1>
                <span className="px-2 py-0.5 bg-purple-500/20 text-purple-300 text-xs rounded-full">
                  {project.language}
                </span>
              </div>
              {project.description && (
                <p className="text-gray-400 text-sm mb-3">{project.description}</p>
              )}
              <div className="flex items-center gap-4 text-sm text-gray-500">
                <span className="flex items-center gap-1">
                  <FileCode className="w-4 h-4" />
                  {project.files.length} 个文件
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  创建于 {new Date(project.createdAt).toLocaleString('zh-CN')}
                </span>
              </div>
            </div>

            {/* 文件浏览 */}
            <div className="flex gap-6">
              {/* 文件列表 */}
              <div className="w-64 flex-shrink-0">
                <h3 className="text-gray-300 text-sm font-medium mb-3">文件列表</h3>
                <div className="space-y-1">
                  {project.files.map((file) => (
                    <button
                      key={file.id}
                      onClick={() => setActiveFileId(file.id)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                        activeFile?.id === file.id
                          ? 'bg-purple-600/30 text-purple-300 border border-purple-500/30'
                          : 'text-gray-400 hover:bg-white/5 hover:text-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <FileCode className="w-4 h-4 flex-shrink-0" />
                        <span className="truncate">{file.filename}</span>
                      </div>
                      {file.language && (
                        <span className="text-xs text-gray-500 ml-6">{file.language}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* 代码内容 */}
              <div className="flex-1 min-w-0">
                {activeFile ? (
                  <div className="bg-white/10 backdrop-blur-lg rounded-xl overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 bg-white/5 border-b border-white/10">
                      <div className="flex items-center gap-3">
                        <span className="text-gray-300 text-sm font-mono">
                          {activeFile.filename}
                        </span>
                        {activeFile.language && (
                          <span className="px-2 py-0.5 bg-white/10 text-gray-400 text-xs rounded-full">
                            {activeFile.language}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {activeFile.filename.toLowerCase().endsWith('.html') && (
                          <button
                            onClick={() => setPreviewFile(activeFile)}
                            className="flex items-center gap-1 px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 rounded-lg text-sm transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                            预览
                          </button>
                        )}
                        <button
                          onClick={() => handleCopy(activeFile)}
                          className="flex items-center gap-1 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-gray-300 rounded-lg text-sm transition-colors"
                        >
                          {copiedId === activeFile.id ? (
                            <>
                              <Check className="w-4 h-4 text-green-400" />
                              <span className="text-green-400">已复制</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4" />
                              复制
                            </>
                          )}
                        </button>
                        <button
                          onClick={() => handleDownload(activeFile)}
                          className="flex items-center gap-1 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-gray-300 rounded-lg text-sm transition-colors"
                        >
                          <Download className="w-4 h-4" />
                          下载
                        </button>
                      </div>
                    </div>
                    <pre className="p-4 text-gray-300 text-sm overflow-x-auto max-h-[calc(100vh-20rem)] overflow-y-auto">
                      <code>{activeFile.code}</code>
                    </pre>
                  </div>
                ) : (
                  <div className="bg-white/10 backdrop-blur-lg rounded-xl p-12 text-center">
                    <FileCode className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                    <p className="text-gray-500">选择一个文件查看代码</p>
                  </div>
                )}
              </div>
            </div>

            {/* 预览弹窗 */}
            {previewFile && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                <div className="w-full max-w-6xl h-[85vh]">
                  <CodePreview
                code={previewFile.code}
                filename={previewFile.filename}
                files={project?.files.map((f) => ({ filename: f.filename, code: f.code }))}
                onClose={() => setPreviewFile(null)}
              />
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
