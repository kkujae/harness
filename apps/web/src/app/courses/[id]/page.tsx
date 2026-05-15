'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useBrand } from '@/lib/brand-context';
import { TopBar } from '@/components/top-bar';

// ────────────────────────────────────────────────────────────
// Types — API 응답 형태
// ────────────────────────────────────────────────────────────

type ApiLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
type CourseLevel = '입문' | '초급' | '중급' | '고급' | '전문가';

interface ApiSession {
  id: string;
  order: number;
  title: string;
  date?: string;
  duration?: string;
  description?: string;
}

interface ApiInstructor {
  id: string;
  user: {
    name: string;
    bio?: string;
  };
}

interface ApiCohort {
  id: string;
  price?: number;
  instructor?: ApiInstructor;
  sessions?: ApiSession[];
}

interface ApiCourseDetail {
  id: string;
  title: string;
  description?: string;
  level: ApiLevel;
  thumbnail?: string;
  cohorts?: ApiCohort[];
}

// ────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────

const API_LEVEL_MAP: Record<ApiLevel, CourseLevel> = {
  BEGINNER: '입문',
  INTERMEDIATE: '중급',
  ADVANCED: '고급',
};

function mapLevel(level: ApiLevel): CourseLevel {
  return API_LEVEL_MAP[level] ?? '입문';
}

const LEVEL_BADGE: Record<CourseLevel, string> = {
  입문: 'bg-gray-100 text-gray-600',
  초급: 'bg-blue-100 text-blue-700',
  중급: 'bg-indigo-100 text-indigo-700',
  고급: 'bg-purple-100 text-purple-700',
  전문가: 'bg-red-100 text-red-700',
};

// ────────────────────────────────────────────────────────────
// Component
// ────────────────────────────────────────────────────────────

export default function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { config } = useBrand();

  const [course, setCourse] = useState<ApiCourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? '';
    fetch(`${apiUrl}/courses/${id}`)
      .then((res) => {
        if (res.status === 404) {
          setNotFound(true);
          setLoading(false);
          return null;
        }
        if (!res.ok) throw new Error(`서버 오류: ${res.status}`);
        return res.json() as Promise<ApiCourseDetail>;
      })
      .then((data) => {
        if (data) {
          setCourse(data);
          setLoading(false);
        }
      })
      .catch((err: Error) => {
        setError(err.message);
        setLoading(false);
      });
  }, [id]);

  const isEmerald = config.primaryColor === 'emerald';
  const btnClass = isEmerald
    ? 'bg-emerald-600 hover:bg-emerald-700'
    : 'bg-indigo-600 hover:bg-indigo-700';
  const accentText = isEmerald ? 'text-emerald-700' : 'text-indigo-700';
  const stepDot = isEmerald ? 'bg-emerald-500' : 'bg-indigo-500';
  const stepLine = isEmerald ? 'bg-emerald-200' : 'bg-indigo-200';

  // ── 로딩 상태 ──
  if (loading) {
    return (
      <>
        <TopBar />
        <main className="min-h-screen flex items-center justify-center bg-gray-50">
          <p className="text-gray-400 text-base">과정 정보를 불러오는 중입니다…</p>
        </main>
      </>
    );
  }

  // ── 404 상태 ──
  if (notFound || !course) {
    return (
      <>
        <TopBar />
        <main className="min-h-screen flex flex-col items-center justify-center gap-4 bg-gray-50 px-4">
          <p className="text-2xl font-bold text-gray-700">과정을 찾을 수 없습니다.</p>
          <p className="text-gray-400">ID: {id}</p>
          <Link
            href="/courses"
            className={`text-sm font-medium ${accentText} underline underline-offset-2`}
          >
            ← 과정 목록으로 돌아가기
          </Link>
        </main>
      </>
    );
  }

  // ── 에러 상태 ──
  if (error) {
    return (
      <>
        <TopBar />
        <main className="min-h-screen flex flex-col items-center justify-center gap-4 bg-gray-50 px-4">
          <p className="text-xl font-bold text-red-600">오류가 발생했습니다.</p>
          <p className="text-gray-500 text-sm">{error}</p>
          <Link
            href="/courses"
            className={`text-sm font-medium ${accentText} underline underline-offset-2`}
          >
            ← 과정 목록으로 돌아가기
          </Link>
        </main>
      </>
    );
  }

  // ── 데이터 파생 ──
  const level = mapLevel(course.level);
  const firstCohort = course.cohorts?.[0];
  const instructorName = firstCohort?.instructor?.user?.name ?? null;
  const instructorBio = firstCohort?.instructor?.user?.bio ?? null;
  const sessions = firstCohort?.sessions ?? [];
  const price = firstCohort?.price ?? null;
  const thumbnail = course.thumbnail ?? `/thumbnails/${course.id}.jpg`;

  const formatFee = (fee: number | null) => {
    if (fee === null) return '문의';
    if (fee === 0) return '무료';
    return `${fee.toLocaleString('ko-KR')}원`;
  };

  return (
    <main className="min-h-screen bg-gray-50">
      {/* ── TopBar ── */}
      <TopBar />

      {/* ── 뒤로가기 ── */}
      <div className="max-w-3xl mx-auto px-4 pt-6">
        <Link
          href="/courses"
          className={`inline-flex items-center gap-1 text-sm font-medium ${accentText} hover:underline`}
        >
          ← 과정 목록
        </Link>
      </div>

      {/* ── 썸네일 ── */}
      <section className="max-w-3xl mx-auto px-4 mt-4">
        <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-slate-200">
          <Image
            src={thumbnail}
            alt={course.title}
            fill
            sizes="(max-width: 768px) 100vw, 768px"
            className="object-cover"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <span
            className={`absolute top-3 left-3 text-xs font-semibold px-2.5 py-1 rounded-full ${LEVEL_BADGE[level]}`}
          >
            {level}
          </span>
        </div>
      </section>

      {/* ── 과정 기본 정보 ── */}
      <section className="max-w-3xl mx-auto px-4 mt-6 bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 leading-tight">
          {course.title}
        </h1>
        {course.description && (
          <p className="mt-3 text-gray-600 text-base leading-relaxed">
            {course.description}
          </p>
        )}

        {/* 메타 그리드 */}
        <dl className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-gray-400 font-medium">레벨</dt>
            <dd className="text-sm font-semibold text-gray-800">{level}</dd>
          </div>
          {instructorName && (
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-gray-400 font-medium">강사</dt>
              <dd className="text-sm font-semibold text-gray-800">{instructorName}</dd>
            </div>
          )}
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-gray-400 font-medium">수강료</dt>
            <dd className="text-base font-bold text-gray-900">{formatFee(price)}</dd>
          </div>
        </dl>

        {/* 강사 소개 */}
        {instructorBio && (
          <div className="mt-5 p-4 rounded-xl bg-gray-50 border border-gray-100">
            <p className="text-xs text-gray-400 font-medium mb-1">강사 소개</p>
            <p className="text-sm text-gray-700">{instructorBio}</p>
          </div>
        )}

        {/* 수강신청 버튼 */}
        <button
          onClick={() => router.push(`/courses/${id}/pay`)}
          className={`mt-6 w-full py-3 rounded-xl text-white text-base font-bold transition-colors ${btnClass}`}
        >
          수강신청
        </button>
      </section>

      {/* ── 회차 목록 ── */}
      {sessions.length > 0 && (
        <section className="max-w-3xl mx-auto px-4 mt-6 mb-12">
          <h2 className="text-lg font-bold text-gray-800 mb-4">커리큘럼</h2>

          <ol className="relative flex flex-col gap-0">
            {sessions.map((session, idx) => {
              const isLast = idx === sessions.length - 1;
              return (
                <li key={session.id ?? session.order} className="relative flex gap-4">
                  {/* 타임라인 연결선 */}
                  {!isLast && (
                    <div
                      className={`absolute left-3.5 top-7 bottom-0 w-0.5 ${stepLine}`}
                    />
                  )}

                  {/* 번호 닷 */}
                  <div className="flex-none flex flex-col items-center">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold z-10 ${stepDot}`}
                    >
                      {session.order}
                    </div>
                  </div>

                  {/* 회차 카드 */}
                  <div className="flex-1 pb-6">
                    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-gray-900">
                          {session.order}회차. {session.title}
                        </h3>
                        {(session.date ?? session.duration) && (
                          <span className="text-xs text-gray-400 whitespace-nowrap">
                            {[session.date, session.duration]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        )}
                      </div>
                      {session.description && (
                        <p className="mt-1.5 text-xs text-gray-500 leading-relaxed">
                          {session.description}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          {/* 하단 수강신청 버튼 (모바일 편의) */}
          <button
            onClick={() => router.push(`/courses/${id}/pay`)}
            className={`w-full py-3 rounded-xl text-white text-base font-bold transition-colors ${btnClass}`}
          >
            수강신청
          </button>
        </section>
      )}

      {/* sessions 없을 때 하단 버튼만 별도 표시 */}
      {sessions.length === 0 && (
        <div className="max-w-3xl mx-auto px-4 mt-6 mb-12">
          <button
            onClick={() => router.push(`/courses/${id}/pay`)}
            className={`w-full py-3 rounded-xl text-white text-base font-bold transition-colors ${btnClass}`}
          >
            수강신청
          </button>
        </div>
      )}
    </main>
  );
}
