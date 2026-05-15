'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useBrand } from '@/lib/brand-context';

export default function Home() {
  const { config } = useBrand();

  const primaryBtnClass =
    config.primaryColor === 'emerald'
      ? 'bg-emerald-600 hover:bg-emerald-700'
      : 'bg-indigo-600 hover:bg-indigo-700';

  return (
    <main className="relative flex h-[100dvh] w-full items-center justify-center overflow-hidden">
      {/* 배경 이미지 (없으면 gradient fallback) */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-slate-800 to-slate-900">
        <Image
          src="/heroes/placeholder.jpg"
          alt="배경"
          fill
          priority
          className="object-cover"
          onError={(e) => {
            // 이미지 로드 실패 시 숨김 → gradient fallback 노출
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
      </div>

      {/* 어두운 오버레이 */}
      <div className="absolute inset-0 bg-black/60" />

      {/* 콘텐츠 */}
      <div className="relative z-10 flex flex-col items-center gap-8 px-6 text-center text-white">
        {/* 브랜드 로고 */}
        <div className="h-20 w-20">
          <Image
            src={config.logo}
            alt={`${config.name} 로고`}
            width={80}
            height={80}
            className="object-contain"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
        </div>

        {/* 학원 이름 + 슬로건 */}
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            {config.name}
          </h1>
          <p className="text-lg font-medium text-white/80 sm:text-xl">
            {config.slogan}
          </p>
        </div>

        {/* 버튼 그룹: 모바일 세로 / 데스크톱 가로 */}
        <div className="flex w-full max-w-xs flex-col gap-3 sm:w-auto sm:flex-row sm:gap-4">
          <Link
            href="/auth/login"
            className={`rounded-xl px-8 py-3 text-base font-semibold text-white transition-colors ${primaryBtnClass}`}
          >
            로그인
          </Link>
          <Link
            href="/auth/register"
            className="rounded-xl border-2 border-white px-8 py-3 text-base font-semibold text-white transition-colors hover:bg-white/10"
          >
            회원가입
          </Link>
        </div>
      </div>
    </main>
  );
}
