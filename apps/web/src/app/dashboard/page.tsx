'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { TopBar } from '@/components/top-bar';
import { useBrand } from '@/lib/brand-context';

/* ── 타입 ─────────────────────────────────────────────────────────────── */

interface CourseData {
  id: string;
  title: string;
  level: string;
}

interface CohortData {
  id: string;
  course: CourseData;
}

interface EnrollmentData {
  id: string;
  status: string;          // PENDING | ACTIVE | REFUNDED | ...
  enrolledAt: string;
  cohort: CohortData;
}

interface PaymentData {
  id: string;
  status: string;          // PENDING | PAID | CANCELLED | FAILED
  createdAt: string;
  enrollment: EnrollmentData;
}

/* ── 헬퍼 ─────────────────────────────────────────────────────────────── */

const ENROLLMENT_STATUS_LABEL: Record<string, string> = {
  ACTIVE:   '수강 중',
  PENDING:  '대기 중',
  REFUNDED: '환불됨',
  DROPPED:  '수강 취소',
};

const ENROLLMENT_STATUS_COLOR: Record<string, string> = {
  ACTIVE:   'bg-green-100 text-green-700',
  PENDING:  'bg-yellow-100 text-yellow-700',
  REFUNDED: 'bg-gray-100 text-gray-500',
  DROPPED:  'bg-red-100 text-red-600',
};

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

/* ── 컴포넌트 ──────────────────────────────────────────────────────────── */

export default function DashboardPage() {
  const { config } = useBrand();
  const router = useRouter();

  const [payments, setPayments] = useState<PaymentData[]>([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.replace('/auth/login');
      return;
    }

    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? '';

    fetch(`${apiUrl}/payments/my`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`서버 오류 (${res.status})`);
        return res.json() as Promise<PaymentData[]>;
      })
      .then((data) => setPayments(data))
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : '알 수 없는 오류';
        setError(msg);
        // graceful: 에러여도 빈 목록으로 계속 렌더링
        setPayments([]);
      })
      .finally(() => setLoading(false));
  }, [router]);

  /* 결제 중 PAID 상태만 수강 현황으로 표시 */
  const enrollments = payments
    .filter((p) => p.status === 'PAID')
    .map((p) => p.enrollment);

  /* ── 렌더 ── */

  return (
    <div className="min-h-screen bg-gray-50">
      <TopBar />

      <main className="max-w-4xl mx-auto px-4 py-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">대시보드</h2>
        <p className="text-sm text-gray-500 mb-8">안녕하세요, {config.name}에 오신 것을 환영합니다.</p>

        <h3 className="text-lg font-semibold text-gray-800 mb-4">내 수강 현황</h3>

        {/* 로딩 */}
        {loading && (
          <p className="text-gray-500 text-sm">수강 정보를 불러오는 중입니다…</p>
        )}

        {/* 에러 안내 (graceful — 빈 상태로 이어짐) */}
        {!loading && error && (
          <p className="text-sm text-red-500 mb-4">
            수강 정보를 불러오지 못했습니다. ({error})
          </p>
        )}

        {/* 수강 카드 목록 */}
        {!loading && enrollments.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {enrollments.map((enrollment) => {
              const course      = enrollment.cohort.course;
              const statusLabel = ENROLLMENT_STATUS_LABEL[enrollment.status] ?? enrollment.status;
              const statusColor = ENROLLMENT_STATUS_COLOR[enrollment.status] ?? 'bg-gray-100 text-gray-600';

              return (
                <Link
                  key={enrollment.id}
                  href={`/courses/${course.id}/learn`}
                  className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-gray-200 hover:shadow-md transition flex flex-col gap-3"
                >
                  <p className="text-base font-semibold text-gray-900 leading-snug">
                    {course.title}
                  </p>

                  <span
                    className={`self-start text-xs font-medium px-2 py-0.5 rounded-full ${statusColor}`}
                  >
                    {statusLabel}
                  </span>

                  <p className="text-xs text-gray-400">
                    수강 시작: {formatDate(enrollment.enrolledAt)}
                  </p>
                </Link>
              );
            })}
          </div>
        )}

        {/* 빈 상태 */}
        {!loading && enrollments.length === 0 && (
          <div className="rounded-xl bg-white p-10 shadow-sm ring-1 ring-gray-200 text-center">
            <p className="text-gray-500 mb-4">수강 중인 과정이 없습니다.</p>
            <Link
              href="/courses"
              className="inline-block text-sm font-medium px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition"
            >
              과정 둘러보기
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
