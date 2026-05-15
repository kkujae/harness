'use client';

import { useState, useMemo, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useBrand } from '@/lib/brand-context';
import { TopBar } from '@/components/top-bar';

// ────────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────────

/** API level enum → 한국어 표시명 */
type ApiLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
type CourseLevel = '입문' | '초급' | '중급' | '고급' | '전문가';

interface ApiCourse {
  id: string;
  title: string;
  level: ApiLevel;
  type?: string;
  description?: string;
  brandCode?: string;
  instructor?: string;
  cohorts?: Array<{ price?: number }>;
}

interface Course {
  id: string;
  title: string;
  instructor?: string;
  level: CourseLevel;
  fee: number | null;
  thumbnail: string;
  description: string;
}

// ────────────────────────────────────────────────────────────
// Level mapping
// ────────────────────────────────────────────────────────────

const API_LEVEL_MAP: Record<ApiLevel, CourseLevel> = {
  BEGINNER: '입문',
  INTERMEDIATE: '중급',
  ADVANCED: '고급',
};

function mapApiLevel(level: ApiLevel): CourseLevel {
  return API_LEVEL_MAP[level] ?? '입문';
}

function mapApiCourse(c: ApiCourse): Course {
  const cohortPrice = c.cohorts?.[0]?.price ?? null;
  return {
    id: c.id,
    title: c.title,
    instructor: c.instructor,
    level: mapApiLevel(c.level),
    fee: cohortPrice,
    thumbnail: `/thumbnails/${c.id}.jpg`,
    description: c.description ?? '',
  };
}

// ────────────────────────────────────────────────────────────
// Constants
// ────────────────────────────────────────────────────────────

const LEVELS: Array<CourseLevel | '전체'> = ['전체', '입문', '초급', '중급', '고급', '전문가'];

const LEVEL_BADGE: Record<CourseLevel, string> = {
  입문: 'bg-gray-100 text-gray-600',
  초급: 'bg-blue-100 text-blue-700',
  중급: 'bg-indigo-100 text-indigo-700',
  고급: 'bg-purple-100 text-purple-700',
  전문가: 'bg-red-100 text-red-700',
};

// ────────────────────────────────────────────────────────────
// Brand → Tailwind class map
// ────────────────────────────────────────────────────────────

function useBrandClasses() {
  const { config } = useBrand();
  const isEmerald = config.primaryColor === 'emerald';
  return {
    activeFilter: isEmerald
      ? 'bg-emerald-600 text-white'
      : 'bg-indigo-600 text-white',
    filterHover: isEmerald
      ? 'hover:bg-emerald-50 hover:text-emerald-700'
      : 'hover:bg-indigo-50 hover:text-indigo-700',
    cardHoverBorder: isEmerald
      ? 'hover:border-emerald-400'
      : 'hover:border-indigo-400',
  };
}

// ────────────────────────────────────────────────────────────
// Component
// ────────────────────────────────────────────────────────────

export default function CoursesPage() {
  const router = useRouter();
  const { config } = useBrand();
  const bc = useBrandClasses();

  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<CourseLevel | '전체'>('전체');

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? '';
    fetch(`${apiUrl}/courses`)
      .then((res) => {
        if (!res.ok) throw new Error(`서버 오류: ${res.status}`);
        return res.json() as Promise<ApiCourse[]>;
      })
      .then((data) => {
        setCourses(data.map(mapApiCourse));
        setLoading(false);
      })
      .catch((err: Error) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  const filtered = useMemo(
    () =>
      selectedLevel === '전체'
        ? courses
        : courses.filter((c) => c.level === selectedLevel),
    [selectedLevel, courses],
  );

  const formatFee = (fee: number | null) => {
    if (fee === null) return '문의';
    if (fee === 0) return '무료';
    return `${fee.toLocaleString('ko-KR')}원`;
  };

  return (
    <>
      <TopBar />
      <main className="min-h-screen bg-gray-50">
        {/* ── 헤더 배너 ── */}
        <section className="bg-gradient-to-r from-slate-800 to-slate-900 py-14 px-4 text-center text-white">
          <p className="text-sm font-medium tracking-widest text-white/60 uppercase mb-2">
            {config.name}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mb-3">과정 안내</h1>
          <p className="text-white/70 text-base sm:text-lg max-w-xl mx-auto">
            {config.slogan} — 지금 바로 원하는 과정을 찾아보세요.
          </p>
        </section>

        {/* ── 레벨 필터 ── */}
        <section className="sticky top-0 z-10 bg-white border-b border-gray-200 shadow-sm">
          <div className="max-w-5xl mx-auto px-4 py-3 flex gap-2 overflow-x-auto">
            {LEVELS.map((lvl) => {
              const isActive = selectedLevel === lvl;
              return (
                <button
                  key={lvl}
                  onClick={() => setSelectedLevel(lvl)}
                  className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium border transition-colors ${
                    isActive
                      ? `${bc.activeFilter} border-transparent`
                      : `border-gray-300 text-gray-600 bg-white ${bc.filterHover}`
                  }`}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </section>

        {/* ── 과정 그리드 ── */}
        <section className="max-w-5xl mx-auto px-4 py-8">
          {loading ? (
            <p className="text-center text-gray-400 py-16 text-base">
              과정을 불러오는 중입니다…
            </p>
          ) : error ? (
            <p className="text-center text-red-500 py-16 text-base">
              과정을 불러오지 못했습니다. ({error})
            </p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-gray-400 py-16 text-base">
              해당 레벨의 과정이 없습니다.
            </p>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((course) => (
                <li key={course.id}>
                  <button
                    type="button"
                    onClick={() => router.push(`/courses/${course.id}`)}
                    className={`w-full text-left bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden transition-all hover:shadow-md ${bc.cardHoverBorder}`}
                  >
                    {/* 썸네일 */}
                    <div className="relative w-full aspect-video bg-slate-200">
                      <Image
                        src={course.thumbnail}
                        alt={course.title}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                      {/* 레벨 뱃지 */}
                      <span
                        className={`absolute top-2 left-2 text-xs font-semibold px-2 py-0.5 rounded-full ${LEVEL_BADGE[course.level]}`}
                      >
                        {course.level}
                      </span>
                    </div>

                    {/* 카드 본문 */}
                    <div className="p-4 flex flex-col gap-1">
                      <h2 className="text-sm font-bold text-gray-900 leading-snug line-clamp-2">
                        {course.title}
                      </h2>
                      {course.instructor && (
                        <p className="text-xs text-gray-500">강사: {course.instructor}</p>
                      )}
                      <p className="mt-2 text-base font-bold text-gray-800">
                        {formatFee(course.fee)}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
