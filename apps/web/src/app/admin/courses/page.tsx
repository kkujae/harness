'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

// ────────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────────

type ApiLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
type ApiType = 'ONLINE' | 'OFFLINE' | 'HYBRID';

interface ApiCourse {
  id: string;
  title: string;
  level: ApiLevel;
  type: ApiType;
  description?: string;
  brandCode?: string;
}

interface Course {
  id: string;
  title: string;
  level: string;
  type: string;
  brandCode: string;
}

// ────────────────────────────────────────────────────────────
// Enum mappings
// ────────────────────────────────────────────────────────────

const LEVEL_MAP: Record<ApiLevel, string> = {
  BEGINNER: '입문',
  INTERMEDIATE: '중급',
  ADVANCED: '고급',
};

const TYPE_MAP: Record<ApiType, string> = {
  ONLINE: '온라인',
  OFFLINE: '오프라인',
  HYBRID: '혼합',
};

function mapApiCourse(c: ApiCourse): Course {
  return {
    id: c.id,
    title: c.title,
    level: LEVEL_MAP[c.level] ?? c.level,
    type: TYPE_MAP[c.type] ?? c.type,
    brandCode: c.brandCode ?? '-',
  };
}

// ────────────────────────────────────────────────────────────
// Component
// ────────────────────────────────────────────────────────────

export default function AdminCoursesPage() {
  const router = useRouter();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.replace('/admin/login');
      return;
    }

    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? '';
    fetch(`${apiUrl}/courses`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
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
  }, [router]);

  const handleCreate = () => {
    router.push('/admin/courses/new');
  };

  const handleRowClick = (id: string) => {
    router.push(`/admin/courses/${id}`);
  };

  return (
    <div>
      {/* 헤더 */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">과정 관리</h1>
          <p className="text-sm text-gray-500 mt-1">
            {loading
              ? '과정을 불러오는 중…'
              : error
                ? '과정 목록을 불러오지 못했습니다.'
                : `총 ${courses.length}개의 과정이 등록되어 있습니다.`}
          </p>
        </div>
        <button
          onClick={handleCreate}
          className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors"
        >
          + 과정 개설
        </button>
      </div>

      {/* 로딩 상태 */}
      {loading && (
        <p className="text-center text-gray-400 py-16 text-base">
          과정을 불러오는 중입니다…
        </p>
      )}

      {/* 에러 상태 */}
      {!loading && error && (
        <p className="text-center text-red-500 py-16 text-base">
          과정을 불러오지 못했습니다. ({error})
        </p>
      )}

      {/* 빈 상태 */}
      {!loading && !error && courses.length === 0 && (
        <p className="text-center text-gray-400 py-16 text-base">
          등록된 과정이 없습니다.
        </p>
      )}

      {/* 테이블 */}
      {!loading && !error && courses.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  제목
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  레벨
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  유형
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  브랜드
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {courses.map((course) => (
                <tr
                  key={course.id}
                  onClick={() => handleRowClick(course.id)}
                  className="hover:bg-indigo-50 cursor-pointer transition-colors"
                >
                  <td className="px-6 py-4 text-sm font-medium text-gray-900">
                    {course.title}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">{course.level}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{course.type}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{course.brandCode}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
