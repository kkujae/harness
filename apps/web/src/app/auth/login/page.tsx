'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useBrand } from '@/lib/brand-context';

// ── Tailwind 동적 클래스 매핑 ─────────────────────────────────
// Tailwind는 빌드 시 정적 분석으로 클래스를 수집하므로
// 동적 문자열 조합(bg-${color}-600) 대신 전체 클래스명을 맵으로 관리한다.
const colorMap = {
  indigo: {
    bg:          'bg-indigo-600',
    bgHover:     'hover:bg-indigo-700',
    bgLight:     'bg-indigo-50',
    ring:        'focus:ring-indigo-500',
    border:      'focus:border-indigo-500',
    text:        'text-indigo-600',
    textHover:   'hover:text-indigo-800',
  },
  emerald: {
    bg:          'bg-emerald-600',
    bgHover:     'hover:bg-emerald-700',
    bgLight:     'bg-emerald-50',
    ring:        'focus:ring-emerald-500',
    border:      'focus:border-emerald-500',
    text:        'text-emerald-600',
    textHover:   'hover:text-emerald-800',
  },
} as const;

type ColorKey = keyof typeof colorMap;

// ── 컴포넌트 ─────────────────────────────────────────────────
export default function LoginPage() {
  const router   = useRouter();
  const { config } = useBrand();

  const color = (colorMap[config.primaryColor as ColorKey] ?? colorMap.indigo);

  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/login`, {
        method:      'POST',
        headers:     { 'Content-Type': 'application/json' },
        credentials: 'include',
        body:        JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message ?? '로그인에 실패했습니다. 다시 시도해주세요.');
        return;
      }

      // TODO: 프로덕션에서는 httpOnly cookie로 교체
      localStorage.setItem('token', data.accessToken);
      router.push('/dashboard');
    } catch {
      setError('서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-12">
      <div className="w-full max-w-md space-y-8">

        {/* 로고 + 타이틀 */}
        <div className="flex flex-col items-center gap-3">
          <div className={`flex h-16 w-16 items-center justify-center rounded-2xl ${color.bgLight}`}>
            <Image
              src={config.logo}
              alt={`${config.name} 로고`}
              width={40}
              height={40}
              priority
              onError={(e) => {
                // 로고 파일 미존재 시 fallback 텍스트 표시
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            {config.name}
          </h1>
          <p className="text-sm text-gray-500">{config.slogan}</p>
        </div>

        {/* 로그인 카드 */}
        <div className="rounded-2xl bg-white px-8 py-10 shadow-sm ring-1 ring-gray-200">
          <h2 className="mb-6 text-center text-lg font-semibold text-gray-800">
            로그인
          </h2>

          <form onSubmit={handleSubmit} noValidate className="space-y-5">

            {/* 이메일 */}
            <div>
              <label
                htmlFor="email"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                이메일
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@email.com"
                className={`
                  block w-full rounded-lg border border-gray-300 bg-white
                  px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400
                  outline-none transition
                  focus:ring-2 ${color.ring} ${color.border}
                  disabled:cursor-not-allowed disabled:bg-gray-50
                `}
                disabled={loading}
              />
            </div>

            {/* 비밀번호 */}
            <div>
              <label
                htmlFor="password"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                비밀번호
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="비밀번호를 입력하세요"
                className={`
                  block w-full rounded-lg border border-gray-300 bg-white
                  px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400
                  outline-none transition
                  focus:ring-2 ${color.ring} ${color.border}
                  disabled:cursor-not-allowed disabled:bg-gray-50
                `}
                disabled={loading}
              />
            </div>

            {/* 에러 메시지 */}
            {error && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-600"
              >
                {error}
              </p>
            )}

            {/* 로그인 버튼 */}
            <button
              type="submit"
              disabled={loading}
              className={`
                w-full rounded-lg px-4 py-2.5 text-sm font-semibold text-white
                transition-colors
                ${color.bg} ${color.bgHover}
                disabled:cursor-not-allowed disabled:opacity-60
                focus:outline-none focus:ring-2 ${color.ring} focus:ring-offset-2
              `}
            >
              {loading ? '로그인 중…' : '로그인'}
            </button>
          </form>
        </div>

        {/* 회원가입 링크 */}
        <p className="text-center text-sm text-gray-500">
          아직 계정이 없으신가요?{' '}
          <Link
            href="/auth/register"
            className={`font-medium ${color.text} ${color.textHover} transition-colors`}
          >
            회원가입
          </Link>
        </p>
      </div>
    </main>
  );
}
