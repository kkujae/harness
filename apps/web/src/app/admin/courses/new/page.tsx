'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { brands } from '@/config/brands';

// ────────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────────

type Level = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
type CourseType = 'SHORT' | 'REGULAR' | 'INTENSIVE';

interface FormState {
  title: string;
  level: Level;
  type: CourseType;
  description: string;
}

// ────────────────────────────────────────────────────────────
// Constants
// ────────────────────────────────────────────────────────────

const LEVEL_OPTIONS: { value: Level; label: string }[] = [
  { value: 'BEGINNER', label: '입문 (BEGINNER)' },
  { value: 'INTERMEDIATE', label: '중급 (INTERMEDIATE)' },
  { value: 'ADVANCED', label: '고급 (ADVANCED)' },
];

const TYPE_OPTIONS: { value: CourseType; label: string }[] = [
  { value: 'SHORT', label: '단기 (SHORT)' },
  { value: 'REGULAR', label: '정규 (REGULAR)' },
  { value: 'INTENSIVE', label: '집중 (INTENSIVE)' },
];

// ────────────────────────────────────────────────────────────
// Component
// ────────────────────────────────────────────────────────────

export default function NewCoursePage() {
  const router = useRouter();

  const [form, setForm] = useState<FormState>({
    title: '',
    level: 'BEGINNER',
    type: 'REGULAR',
    description: '',
  });
  const [brandCode, setBrandCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // 토큰 없으면 로그인으로 리다이렉트
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.replace('/admin/login');
    }
  }, [router]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    // 프론트 유효성 검증
    if (!form.title.trim()) {
      setError('과정명을 입력해주세요.');
      setLoading(false);
      return;
    }
    if (!form.description.trim()) {
      setError('설명을 입력해주세요.');
      setLoading(false);
      return;
    }
    if (!brandCode) {
      setError('브랜드를 선택해주세요.');
      setLoading(false);
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      router.replace('/admin/login');
      return;
    }

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/courses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: form.title,
          level: form.level,
          type: form.type,
          description: form.description,
          brandCode,
        }),
      });

      if (!res.ok) {
        if (res.status === 401) {
          setError('로그인이 만료되었습니다. 다시 로그인해주세요.');
          router.replace('/admin/login');
          return;
        }
        if (res.status === 403) {
          setError('관리자 권한이 필요합니다.');
          return;
        }
        const data = await res.json().catch(() => null);
        setError(data?.message || '과정 개설에 실패했습니다. 입력값을 확인해주세요.');
        return;
      }

      router.push('/admin/courses');
    } catch {
      setError('서버와 통신 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    router.push('/admin/courses');
  };

  return (
    <div>
      {/* 페이지 헤더 */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">과정 개설</h1>
        <p className="text-sm text-gray-500 mt-1">새 교육 과정을 등록합니다.</p>
      </div>

      {/* 폼 카드 */}
      <div className="max-w-2xl bg-white rounded-xl shadow-sm border border-gray-200 p-8">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 과정명 */}
          <div>
            <label
              htmlFor="title"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              과정명 <span className="text-red-500">*</span>
            </label>
            <input
              id="title"
              name="title"
              type="text"
              required
              value={form.title}
              onChange={handleChange}
              placeholder="예: React 기초 과정"
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* 레벨 */}
          <div>
            <label
              htmlFor="level"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              레벨
            </label>
            <select
              id="level"
              name="level"
              value={form.level}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
            >
              {LEVEL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* 유형 */}
          <div>
            <label
              htmlFor="type"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              유형
            </label>
            <select
              id="type"
              name="type"
              value={form.type}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
            >
              {TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* 설명 */}
          <div>
            <label
              htmlFor="description"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              설명
            </label>
            <textarea
              id="description"
              name="description"
              rows={4}
              value={form.description}
              onChange={handleChange}
              placeholder="과정에 대한 간략한 설명을 입력하세요."
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>

          {/* 브랜드 */}
          <div>
            <label
              htmlFor="brandCode"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              브랜드 <span className="text-red-500">*</span>
            </label>
            <select
              id="brandCode"
              name="brandCode"
              value={brandCode}
              onChange={(e) => setBrandCode(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
            >
              <option value="">브랜드 선택 *</option>
              {(Object.entries(brands) as [string, { name: string }][]).map(([code, brand]) => (
                <option key={code} value={code}>
                  {brand.name}
                </option>
              ))}
            </select>
          </div>

          {/* 에러 메시지 */}
          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          {/* 버튼 영역 */}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium py-2 px-4 rounded-md transition-colors text-sm"
            >
              {loading ? '저장 중...' : '과정 개설'}
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="flex-1 bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 font-medium py-2 px-4 rounded-md transition-colors text-sm"
            >
              취소
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
