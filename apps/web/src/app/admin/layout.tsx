'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

const NAV_ITEMS = [
  { label: '대시보드', href: '/admin/dashboard' },
  { label: '학생', href: '/admin/students' },
  { label: '강사', href: '/admin/instructors' },
  { label: '과정/기수', href: '/admin/courses' },
  { label: '출결', href: '/admin/attendance' },
  { label: '수강권한', href: '/admin/enrollment' },
  { label: 'CBT', href: '/admin/cbt' },
  { label: '결제', href: '/admin/payments' },
  { label: '알림', href: '/admin/notifications' },
  { label: '통계', href: '/admin/statistics' },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = () => {
    localStorage.removeItem('jwt');
    router.push('/admin/login');
  };

  return (
    <div className="min-h-screen bg-gray-100">
      {/* 좌측 사이드바 */}
      <aside className="w-60 bg-gray-900 text-white h-screen fixed top-0 left-0 flex flex-col">
        {/* 로고 */}
        <div className="px-6 py-5 border-b border-gray-700">
          <span className="text-lg font-bold tracking-tight">Academy Admin</span>
        </div>

        {/* 메뉴 */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center px-3 py-2 text-sm font-medium rounded transition-colors ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* 하단 로그아웃 */}
        <div className="px-3 py-4 border-t border-gray-700">
          <button
            onClick={handleLogout}
            className="w-full text-left px-3 py-2 text-sm font-medium text-gray-300 hover:bg-gray-700 hover:text-white rounded transition-colors"
          >
            로그아웃
          </button>
        </div>
      </aside>

      {/* 우측 콘텐츠 영역 */}
      <main className="ml-60 p-6 min-h-screen">{children}</main>
    </div>
  );
}
