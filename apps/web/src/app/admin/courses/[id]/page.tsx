'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';

// ────────────────────────────────────────────────────────────
// Types — API 응답 형태
// ────────────────────────────────────────────────────────────

type ApiLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
type ApiCourseType = 'ONLINE' | 'OFFLINE' | 'HYBRID';
type ApiCohortStatus = 'OPEN' | 'RECRUITING' | 'IN_PROGRESS' | 'COMPLETED';

interface ApiSession {
  id: string;
  order: number;
  title: string;
}

interface ApiInstructor {
  id: string;
  user: {
    name: string;
  };
}

interface ApiCohort {
  id: string;
  cohortNumber: number;
  capacity: number;
  startDate: string;
  endDate: string;
  status: ApiCohortStatus;
  instructor?: ApiInstructor;
  sessions: ApiSession[];
  _count: {
    enrollments: number;
  };
}

interface ApiCourseDetail {
  id: string;
  title: string;
  description?: string;
  level: ApiLevel;
  type: ApiCourseType;
  cohorts: ApiCohort[];
}

// ────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────

const LEVEL_MAP: Record<ApiLevel, string> = {
  BEGINNER: '입문',
  INTERMEDIATE: '중급',
  ADVANCED: '고급',
};

const TYPE_MAP: Record<ApiCourseType, string> = {
  ONLINE: '온라인',
  OFFLINE: '오프라인',
  HYBRID: '혼합',
};

const COHORT_STATUS_MAP: Record<ApiCohortStatus, string> = {
  OPEN: '준비중',
  RECRUITING: '모집중',
  IN_PROGRESS: '운영중',
  COMPLETED: '종료',
};

const COHORT_STATUS_STYLES: Record<ApiCohortStatus, string> = {
  OPEN: 'bg-yellow-100 text-yellow-700',
  RECRUITING: 'bg-blue-100 text-blue-700',
  IN_PROGRESS: 'bg-green-100 text-green-700',
  COMPLETED: 'bg-gray-100 text-gray-500',
};

function formatDate(dateStr: string): string {
  if (!dateStr) return '-';
  return dateStr.slice(0, 10); // ISO 날짜에서 YYYY-MM-DD 추출
}

// ────────────────────────────────────────────────────────────
// Component
// ────────────────────────────────────────────────────────────

export default function AdminCourseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [course, setCourse] = useState<ApiCourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/admin/login');
      return;
    }

    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? '';
    fetch(`${apiUrl}/courses/${id}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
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
  }, [id, router]);

  const handleAddSession = () => {
    router.push(`/admin/courses/${id}/cohorts/new`);
  };

  // ── 로딩 상태 ──
  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <p className="text-gray-400 text-base">과정 정보를 불러오는 중입니다…</p>
      </div>
    );
  }

  // ── 에러 상태 ──
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center gap-3">
        <p className="text-red-600 font-semibold">오류가 발생했습니다.</p>
        <p className="text-gray-500 text-sm">{error}</p>
        <button
          onClick={() => router.push('/admin/courses')}
          className="text-sm text-indigo-600 hover:underline"
        >
          ← 과정 목록으로 돌아가기
        </button>
      </div>
    );
  }

  // ── 404 상태 ──
  if (notFound || !course) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center gap-3">
        <p className="text-gray-400 text-lg">과정을 찾을 수 없습니다.</p>
        <button
          onClick={() => router.push('/admin/courses')}
          className="text-sm text-indigo-600 hover:underline"
        >
          ← 과정 목록으로 돌아가기
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 뒤로가기 */}
      <button
        onClick={() => router.push('/admin/courses')}
        className="text-sm text-indigo-600 hover:underline flex items-center gap-1"
      >
        ← 과정 목록
      </button>

      {/* 과정 상세 카드 */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">{course.title}</h1>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-3 mb-4">
          <div>
            <dt className="text-xs font-semibold text-gray-400 uppercase tracking-wider">레벨</dt>
            <dd className="mt-1 text-sm text-gray-800">{LEVEL_MAP[course.level] ?? course.level}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-gray-400 uppercase tracking-wider">유형</dt>
            <dd className="mt-1 text-sm text-gray-800">{TYPE_MAP[course.type] ?? course.type}</dd>
          </div>
        </dl>
        {course.description && (
          <div>
            <dt className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">설명</dt>
            <dd className="text-sm text-gray-700 leading-relaxed">{course.description}</dd>
          </div>
        )}
      </div>

      {/* 기수 목록 */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900">
            기수 목록
            <span className="ml-2 text-sm font-normal text-gray-400">
              ({course.cohorts.length}개)
            </span>
          </h2>
          <button
            onClick={handleAddSession}
            className="px-3 py-1.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors"
          >
            + 기수 추가
          </button>
        </div>

        {course.cohorts.length === 0 ? (
          <div className="px-6 py-12 text-center text-gray-400 text-sm">
            등록된 기수가 없습니다.
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  기수
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  정원
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  수강생
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  강사
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  시작일
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  종료일
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  상태
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {course.cohorts.map((cohort) => (
                <tr key={cohort.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 text-sm font-medium text-gray-900">
                    {cohort.cohortNumber}기
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">{cohort.capacity}명</td>
                  <td className="px-6 py-4 text-sm text-gray-600">
                    {cohort._count.enrollments}명
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">
                    {cohort.instructor?.user?.name ?? '-'}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">{formatDate(cohort.startDate)}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{formatDate(cohort.endDate)}</td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${COHORT_STATUS_STYLES[cohort.status]}`}
                    >
                      {COHORT_STATUS_MAP[cohort.status] ?? cohort.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
