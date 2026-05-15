'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useBrand } from '@/lib/brand-context';

const colorMap = {
  indigo: { bg: 'bg-indigo-600' },
  emerald: { bg: 'bg-emerald-600' },
} as const;

export function TopBar() {
  const { config } = useBrand();
  const color = colorMap[config.primaryColor as keyof typeof colorMap] ?? colorMap.indigo;

  return (
    <header className={`${color.bg} text-white`}>
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2">
          <Image src={config.logo} alt={config.name} width={28} height={28} onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
          <span className="font-bold text-lg">{config.name}</span>
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/courses" className="hover:underline">과정</Link>
          <Link href="/dashboard" className="hover:underline">대시보드</Link>
          <Link href="/auth/login" className="hover:underline">로그아웃</Link>
        </nav>
      </div>
    </header>
  );
}
