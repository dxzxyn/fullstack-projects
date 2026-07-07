'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import Link from 'next/link';
import { CodePreview } from '@/components/code-preview';
import { Eye, Rocket, ExternalLink } from 'lucide-react';

interface CodeFile {
  id?: string;
  filename: string;
  code: string;
  language?: string;
  description?: string;
}

export default function AIAssistantPage() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [taskId, setTaskId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
  const [previewFile, setPreviewFile] = useState<CodeFile | null>(null);
  const [deployUrl, setDeployUrl] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const { user, isAuthenticated } = useAuthStore();

  const generateMutation = useMutation({
    mutationFn: async (data: { title: string; description: string }) => {
      const res = await api.post('/code/generate', data);
      return res.data;
    },
    onSuccess: (data) => {
      if (data.taskId) setTaskId(data.taskId);
      setSaveError('');
      setSaveSuccess('');
    },
  });

  const statusQuery = useQuery({
    queryKey: ['code-status', taskId],
    queryFn: async () => {
      const res = await api.get(`/code/status/${taskId}`);
      return res.data;
    },
    enabled: !!taskId,
    refetchInterval: (query) => {
      const data = query.state.data as any;
      if (data?.status === 'completed' || data?.status === 'failed') return false;
      return 3000;
    },
  });

  const saveProjectMutation = useMutation({
    mutationFn: async (files: CodeFile[]) => {
      const res = await api.post('/code/projects', {
        name: title,
        description: description || title,
        language: 'mixed',
        files: files.map((f) => ({
          filename: f.filename,
          language: f.language || 'text',
          code: f.code,
          description: f.description || '',
        })),
      });
      return res.data;
    },
    onSuccess: () => {
      setSaveSuccess('项目已保存到"我的项目"');
      setSaveError('');
    },
    onError: (err: any) => {
      setSaveError(err.response?.data?.message || '保存失败，请重试');
      setSaveSuccess('');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setTaskId(null);
    setSaveError('');
    setSaveSuccess('');
    generateMutation.mutate({ title, description: description || title });
  };

  const deployMutation = useMutation({
    mutationFn: async (files: CodeFile[]) => {
      const res = await api.post('/deployment', {
        name: title,
        description: description || title,
        files: files.map((f) => ({
          filename: f.filename,
          code: f.code,
        })),
      });
      return res.data;
    },
    onSuccess: (data) => {
      if (data.url) {
        setDeployUrl(`http://localhost:3001${data.url}`);
      }
    },
    onError: (err: any) => {
      setSaveError(err.response?.data?.message || '部署失败，请重试');
    },
  });

  const handleSaveProject = () => {
    const files = statusQuery.data?.result?.files;
    if (!files || files.length === 0) return;
    saveProjectMutation.mutate(files);
  };

  const handleDeploy = () => {
    const files = statusQuery.data?.result?.files;
    if (!files || files.length === 0) return;
    setDeployUrl(null);
    deployMutation.mutate(files);
  };

  const result = statusQuery.data?.result;
  const isCompleted = statusQuery.data?.status === 'completed';
  const allFiles = result?.files as CodeFile[] | undefined;

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">AI 智能助手</h1>
            {mounted && !isAuthenticated && (
              <p className="text-gray-400 text-sm mt-1">
                当前为游客模式，
                <Link href="/login" className="text-purple-400 hover:text-purple-300 underline">
                  登录后可保存项目
                </Link>
              </p>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="bg-white/10 backdrop-blur-lg p-6 rounded-2xl mb-8">
          <div className="space-y-4">
            <div>
              <label className="block text-gray-300 mb-2">任务标题</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：创建一个电商网站"
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-purple-500"
              />
            </div>
            <div>
              <label className="block text-gray-300 mb-2">任务描述（可选）</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="详细描述你的需求..."
                rows={4}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-purple-500"
              />
            </div>
            <button
              type="submit"
              disabled={generateMutation.isPending}
              className="w-full py-3 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-800 text-white rounded-lg font-medium transition-colors"
            >
              {generateMutation.isPending ? 'AI 正在分析...' : '开始生成'}
            </button>
          </div>
        </form>

        {taskId && statusQuery.data && (
          <div className="bg-white/10 backdrop-blur-lg p-6 rounded-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className={`w-3 h-3 rounded-full ${
                  statusQuery.data.status === 'completed' ? 'bg-green-500' :
                  statusQuery.data.status === 'failed' ? 'bg-red-500' : 'bg-yellow-500 animate-pulse'
                }`} />
                <span className="text-white font-medium">
                  {statusQuery.data.status === 'completed' ? '生成完成' :
                   statusQuery.data.status === 'failed' ? '生成失败' : '生成中...'}
                </span>
              </div>

              {isCompleted && result?.files && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const htmlFile = result.files.find((f: CodeFile) =>
                        f.filename.toLowerCase().endsWith('.html')
                      );
                      if (htmlFile) setPreviewFile(htmlFile);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={!result.files.some((f: CodeFile) => f.filename.toLowerCase().endsWith('.html'))}
                  >
                    <Eye className="w-4 h-4" />
                    实时预览
                  </button>
                  {isAuthenticated && (
                    <>
                      <button
                        onClick={handleDeploy}
                        disabled={deployMutation.isPending}
                        className="flex items-center gap-1.5 px-4 py-2 bg-orange-600 hover:bg-orange-700 disabled:bg-orange-800 text-white rounded-lg text-sm font-medium transition-colors"
                      >
                        <Rocket className="w-4 h-4" />
                        {deployMutation.isPending ? '部署中...' : '一键部署'}
                      </button>
                      <button
                        onClick={handleSaveProject}
                        disabled={saveProjectMutation.isPending}
                        className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-green-800 text-white rounded-lg text-sm font-medium transition-colors"
                      >
                        {saveProjectMutation.isPending ? '保存中...' : '保存项目'}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {saveSuccess && (
              <div className="bg-green-500/20 border border-green-500/30 text-green-200 p-3 rounded-lg mb-4 text-sm">
                {saveSuccess}
              </div>
            )}
            {saveError && (
              <div className="bg-red-500/20 border border-red-500/30 text-red-200 p-3 rounded-lg mb-4 text-sm">
                {saveError}
              </div>
            )}
            {deployUrl && (
              <div className="bg-orange-500/20 border border-orange-500/30 text-orange-200 p-3 rounded-lg mb-4 text-sm flex items-center justify-between">
                <span>🚀 部署成功！</span>
                <a
                  href={deployUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-orange-300 hover:text-white underline transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  访问网站
                </a>
              </div>
            )}

            {result?.files && (
              <div className="space-y-4">
                <h3 className="text-white font-semibold">生成的文件：</h3>
                {result.files.map((file: CodeFile, i: number) => (
                  <div key={i} className="bg-black/30 rounded-lg overflow-hidden">
                    <div className="px-4 py-2 bg-white/5 text-gray-300 text-sm font-mono flex justify-between items-center">
                      <span>{file.filename}</span>
                      <div className="flex items-center gap-2">
                        {file.filename.toLowerCase().endsWith('.html') && (
                          <button
                            onClick={() => setPreviewFile(file)}
                            className="text-blue-400 hover:text-blue-300 text-xs flex items-center gap-1 transition-colors"
                          >
                            <Eye className="w-3 h-3" />
                            预览
                          </button>
                        )}
                        {file.language && <span className="text-gray-500">{file.language}</span>}
                      </div>
                    </div>
                    <pre className="p-4 text-gray-300 text-sm overflow-x-auto max-h-64 overflow-y-auto">
                      <code>{file.code}</code>
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 预览弹窗 */}
        {previewFile && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="w-full max-w-6xl h-[85vh]">
              <CodePreview
                code={previewFile.code}
                filename={previewFile.filename}
                files={allFiles?.map((f) => ({ filename: f.filename, code: f.code }))}
                onClose={() => setPreviewFile(null)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
