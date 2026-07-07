import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { QueryProvider } from '@/components/query-provider';
import { AuthInitializer } from '@/components/auth-initializer';
import { Navbar } from '@/components/navbar';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'AI Task Platform',
  description: 'AI 驱动任务协作平台',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className={inter.className}>
        <QueryProvider>
          <AuthInitializer>
            <Navbar />
            {children}
          </AuthInitializer>
        </QueryProvider>
      </body>
    </html>
  );
}
