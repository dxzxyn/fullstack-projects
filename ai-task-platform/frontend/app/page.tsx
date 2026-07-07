import Link from 'next/link';

export default function Home() {
  return (
    <main className="min-h-[calc(100vh-3.5rem)] bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center">
      <div className="text-center space-y-8 px-4">
        <h1 className="text-5xl font-bold text-white mb-4">
          AI Task Platform
        </h1>
        <p className="text-xl text-gray-300 max-w-2xl mx-auto">
          AI 驱动任务协作平台 v2.0 - NestJS + Next.js 15 + PostgreSQL
        </p>
        <div className="flex gap-4 justify-center">
          <Link
            href="/ai-assistant"
            className="px-8 py-4 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors text-lg"
          >
            开始使用 AI 助手
          </Link>
        </div>
        <p className="text-gray-400 text-sm">
          无需登录即可体验，登录后可保存和管理项目
        </p>
      </div>
    </main>
  );
}
