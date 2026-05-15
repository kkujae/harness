'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

// ─── 타입 ─────────────────────────────────────────────────────────────────────

type Role = 'ADMIN' | 'INSTRUCTOR';

interface JwtPayload {
  name?: string;
  sub?: string;
  role?: string;
  [key: string]: unknown;
}

// ─── JWT 디코딩 헬퍼 ──────────────────────────────────────────────────────────

function decodeJwtPayload(token: string): JwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const payload = parts[1];
    // base64url → base64 변환 후 디코딩
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64);
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

// ─── 샘플 바 차트 데이터 (월별 매출, API 미지원 → 준비 중) ────────────────────

const CHART_DATA = [
  { month: '1월', value: 850 },
  { month: '2월', value: 920 },
  { month: '3월', value: 1100 },
  { month: '4월', value: 980 },
  { month: '5월', value: 1250 },
  { month: '6월', value: 1180 },
];

const MAX_CHART_VALUE = Math.max(...CHART_DATA.map((d) => d.value));

const RECENT_STUDENTS = [
  { name: '박민준', course: 'AWS 클라우드 과정', enrolledAt: '2025-05-08', status: '수강 중' },
  { name: '이서연', course: 'AWS 클라우드 과정', enrolledAt: '2025-05-07', status: '수강 중' },
  { name: '김지호', course: '정보처리기사 과정', enrolledAt: '2025-05-06', status: '수강 중' },
  { name: '최수아', course: 'Linux 관리자 과정', enrolledAt: '2025-05-05', status: '수강 중' },
  { name: '정윤서', course: 'AWS 클라우드 과정', enrolledAt: '2025-05-04', status: '수강 중' },
];

const MY_CLASS_STUDENTS = [
  { name: '박민준', progress: 78, attendance: 95, lastScore: 88 },
  { name: '이서연', progress: 85, attendance: 100, lastScore: 94 },
  { name: '김지호', progress: 62, attendance: 82, lastScore: 71 },
  { name: '최수아', progress: 90, attendance: 98, lastScore: 96 },
  { name: '정윤서', progress: 55, attendance: 75, lastScore: 65 },
  { name: '한도현', progress: 73, attendance: 88, lastScore: 80 },
];

// ─── 서브 컴포넌트 ─────────────────────────────────────────────────────────────

function StatCard({
  icon,
  label,
  value,
  bg,
  accent,
}: {
  icon: string;
  label: string;
  value: string;
  bg: string;
  accent: string;
}) {
  return (
    <div className={`rounded-xl shadow-sm border border-gray-100 p-5 flex items-center gap-4 ${bg}`}>
      <span className="text-3xl">{icon}</span>
      <div>
        <p className="text-xs font-medium text-gray-500 mb-0.5">{label}</p>
        <p className={`text-2xl font-bold ${accent}`}>{value}</p>
      </div>
    </div>
  );
}

function ProgressBar({ value }: { value: number }) {
  const color =
    value >= 80 ? 'bg-green-500' : value >= 60 ? 'bg-yellow-400' : 'bg-red-400';
  return (
    <div className="flex items-center gap-2">
      <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${value}%` }} />
      </div>
      <span className="text-xs text-gray-600">{value}%</span>
    </div>
  );
}

// ─── 원장 대시보드 ─────────────────────────────────────────────────────────────

function AdminDashboard({
  studentCount,
  courseCount,
  loading,
}: {
  studentCount: number | null;
  courseCount: number | null;
  loading: boolean;
}) {
  const adminStats = [
    {
      icon: '🧑‍🎓',
      label: '금일 출석',
      value: '준비 중',
      bg: 'bg-blue-50',
      accent: 'text-blue-600',
    },
    {
      icon: '💰',
      label: '월 매출',
      value: '준비 중',
      bg: 'bg-green-50',
      accent: 'text-green-600',
    },
    {
      icon: '📋',
      label: '수강생 수',
      value: loading ? '…' : studentCount !== null ? `${studentCount}명` : '-',
      bg: 'bg-indigo-50',
      accent: 'text-indigo-600',
    },
    {
      icon: '🎓',
      label: '과정 수',
      value: loading ? '…' : courseCount !== null ? `${courseCount}개` : '-',
      bg: 'bg-orange-50',
      accent: 'text-orange-600',
    },
  ];

  return (
    <div className="space-y-8">
      {/* 숫자 카드 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {adminStats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      {/* 매출 추이 차트 (API 미지원 → 준비 중 표시) */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-base font-semibold text-gray-800">월별 매출 추이 (만원)</h2>
          <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
            준비 중 — 샘플 데이터
          </span>
        </div>
        <div className="flex items-end gap-4 h-40">
          {CHART_DATA.map((d) => {
            const heightPct = Math.round((d.value / MAX_CHART_VALUE) * 100);
            return (
              <div key={d.month} className="flex flex-col items-center gap-1 flex-1">
                <span className="text-xs text-gray-500 font-medium">{d.value}</span>
                <div
                  className="w-full bg-indigo-300 rounded-t-md transition-all"
                  style={{ height: `${heightPct}%` }}
                />
                <span className="text-xs text-gray-500">{d.month}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 최근 등록 학생 테이블 (API 미지원 → 준비 중 표시) */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-gray-800">최근 등록 학생</h2>
          <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
            준비 중 — 샘플 데이터
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="pb-3 pr-4 font-medium text-gray-500">이름</th>
                <th className="pb-3 pr-4 font-medium text-gray-500">과정</th>
                <th className="pb-3 pr-4 font-medium text-gray-500">등록일</th>
                <th className="pb-3 font-medium text-gray-500">상태</th>
              </tr>
            </thead>
            <tbody>
              {RECENT_STUDENTS.map((s, i) => (
                <tr
                  key={i}
                  className="border-b border-gray-50 hover:bg-gray-50 transition-colors"
                >
                  <td className="py-3 pr-4 font-medium text-gray-800">{s.name}</td>
                  <td className="py-3 pr-4 text-gray-600">{s.course}</td>
                  <td className="py-3 pr-4 text-gray-500">{s.enrolledAt}</td>
                  <td className="py-3">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
                      {s.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── 강사 대시보드 ─────────────────────────────────────────────────────────────

function InstructorDashboard() {
  const instructorStats = [
    {
      icon: '👥',
      label: '내 반 수강생',
      value: '준비 중',
      bg: 'bg-blue-50',
      accent: 'text-blue-600',
    },
    {
      icon: '✅',
      label: '금일 출석률',
      value: '준비 중',
      bg: 'bg-green-50',
      accent: 'text-green-600',
    },
    {
      icon: '📝',
      label: '이번 주 CBT 응시',
      value: '준비 중',
      bg: 'bg-purple-50',
      accent: 'text-purple-600',
    },
  ];

  return (
    <div className="space-y-8">
      {/* 숫자 카드 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {instructorStats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      {/* 내 반 수강생 테이블 (API 미지원 → 준비 중 표시) */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-gray-800">내 반 수강생 현황</h2>
          <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
            준비 중 — 샘플 데이터
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="pb-3 pr-4 font-medium text-gray-500">이름</th>
                <th className="pb-3 pr-4 font-medium text-gray-500">진도율</th>
                <th className="pb-3 pr-4 font-medium text-gray-500">출석률</th>
                <th className="pb-3 font-medium text-gray-500">최근 시험 점수</th>
              </tr>
            </thead>
            <tbody>
              {MY_CLASS_STUDENTS.map((s, i) => (
                <tr
                  key={i}
                  className="border-b border-gray-50 hover:bg-gray-50 transition-colors"
                >
                  <td className="py-3 pr-4 font-medium text-gray-800">{s.name}</td>
                  <td className="py-3 pr-4">
                    <ProgressBar value={s.progress} />
                  </td>
                  <td className="py-3 pr-4">
                    <ProgressBar value={s.attendance} />
                  </td>
                  <td className="py-3">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        s.lastScore >= 90
                          ? 'bg-green-100 text-green-700'
                          : s.lastScore >= 70
                          ? 'bg-yellow-100 text-yellow-700'
                          : 'bg-red-100 text-red-600'
                      }`}
                    >
                      {s.lastScore}점
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── 메인 페이지 ───────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const router = useRouter();
  const [userName, setUserName] = useState<string>('');
  const [role, setRole] = useState<Role>('ADMIN');
  const [studentCount, setStudentCount] = useState<number | null>(null);
  const [courseCount, setCourseCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. 토큰 확인
    const token = localStorage.getItem('token');
    if (!token) {
      router.replace('/admin/login');
      return;
    }

    // 2. JWT payload 디코딩 → name, role 추출
    const payload = decodeJwtPayload(token);
    if (payload) {
      setUserName(payload.name ?? payload.sub ?? '관리자');
      const rawRole = (payload.role ?? '').toUpperCase();
      if (rawRole === 'INSTRUCTOR') {
        setRole('INSTRUCTOR');
      } else {
        setRole('ADMIN');
      }
    }

    // 3. 학생 수 + 과정 수 병렬 fetch
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? '';
    const headers = { Authorization: `Bearer ${token}` };

    Promise.all([
      fetch(`${apiUrl}/students`, { headers })
        .then((res) => {
          if (!res.ok) throw new Error(`students ${res.status}`);
          return res.json() as Promise<unknown[]>;
        })
        .then((data) => setStudentCount(data.length))
        .catch(() => setStudentCount(null)),

      fetch(`${apiUrl}/courses`, { headers })
        .then((res) => {
          if (!res.ok) throw new Error(`courses ${res.status}`);
          return res.json() as Promise<unknown[]>;
        })
        .then((data) => setCourseCount(data.length))
        .catch(() => setCourseCount(null)),
    ]).finally(() => setLoading(false));
  }, [router]);

  return (
    <div className="space-y-6">
      {/* 헤더: 인사 + 역할 표시 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            안녕하세요, {userName || '…'}님 👋
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {role === 'ADMIN' ? '원장' : '강사'} 대시보드입니다.
          </p>
        </div>
        {/* 역할 배지 (토큰 기반 자동 표시, 토글 없음) */}
        <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-indigo-100 text-indigo-700 self-start sm:self-auto">
          {role === 'ADMIN' ? '🏫 원장' : '👨‍🏫 강사'}
        </span>
      </div>

      {/* 역할별 대시보드 */}
      {role === 'ADMIN' ? (
        <AdminDashboard
          studentCount={studentCount}
          courseCount={courseCount}
          loading={loading}
        />
      ) : (
        <InstructorDashboard />
      )}
    </div>
  );
}
