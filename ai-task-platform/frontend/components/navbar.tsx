'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';

export function Navbar() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuthStore();

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  return (
    <nav className="bg-slate-900/80 backdrop-blur-md border-b border-white/10 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14">
          {/* Logo */}
          <Link href="/" className="text-white font-bold text-lg hover:text-purple-400 transition-colors">
            AI Task Platform
          </Link>

          {/* Navigation Links */}
          <div className="flex items-center gap-6">
            <Link
              href="/ai-assistant"
              className="text-gray-300 hover:text-white text-sm transition-colors"
            >
              AI 助手
            </Link>

            {isAuthenticated && user ? (
              <div className="flex items-center gap-4">
                <Link
                  href="/my-projects"
                  className="text-gray-300 hover:text-white text-sm transition-colors"
                >
                  我的项目
                </Link>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-purple-600 flex items-center justify-center text-white text-xs font-bold">
                      {user.username?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                    <span className="text-gray-300 text-sm hidden sm:block">{user.username}</span>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="text-gray-400 hover:text-red-400 text-sm transition-colors"
                  >
                    退出
                  </button>
                </div>
              </div>
            ) : isLoading ? (
              <div className="text-gray-400 text-sm">加载中...</div>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  href="/login"
                  className="text-gray-300 hover:text-white text-sm transition-colors"
                >
                  登录
                </Link>
                <Link
                  href="/login"
                  className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded-lg transition-colors"
                >
                  注册
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
