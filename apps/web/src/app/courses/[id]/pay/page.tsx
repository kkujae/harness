'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useBrand } from '@/lib/brand-context';

// ────────────────────────────────────────────────────────────
// Types & Sample Data
// ────────────────────────────────────────────────────────────

type PaymentMethod = 'card' | 'transfer' | 'virtual';

interface CoursePayInfo {
  id: string;
  cohortId: string;
  title: string;
  instructor: string;
  originalFee: number;
  discountRate: number;
  discountLabel: string;
  discountedPrice: number;
}

const SAMPLE_COURSES: Record<string, CoursePayInfo> = {
  '1': {
    id: '1',
    cohortId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    title: 'React & Next.js 풀스택 과정',
    instructor: '김지훈',
    originalFee: 990000,
    discountRate: 0.1,
    discountLabel: '조기등록 10% 할인',
    discountedPrice: 891000,
  },
  '2': {
    id: '2',
    cohortId: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
    title: 'AWS 클라우드 아키텍처',
    instructor: '이수빈',
    originalFee: 1290000,
    discountRate: 0.1,
    discountLabel: '조기등록 10% 할인',
    discountedPrice: 1161000,
  },
  '3': {
    id: '3',
    cohortId: 'c3d4e5f6-a7b8-9012-cdef-123456789012',
    title: '파이썬으로 시작하는 데이터 분석',
    instructor: '박민준',
    originalFee: 490000,
    discountRate: 0.1,
    discountLabel: '조기등록 10% 할인',
    discountedPrice: 441000,
  },
  '4': {
    id: '4',
    cohortId: 'd4e5f6a7-b8c9-0123-def0-234567890123',
    title: 'AI/ML 엔지니어링 마스터',
    instructor: '최유나',
    originalFee: 1890000,
    discountRate: 0.1,
    discountLabel: '조기등록 10% 할인',
    discountedPrice: 1701000,
  },
};

const PAYMENT_METHODS: {
  value: PaymentMethod;
  label: string;
  icon: string;
  desc: string;
}[] = [
  { value: 'card',     label: '신용/체크카드', icon: '💳', desc: '국내외 모든 카드 가능' },
  { value: 'transfer', label: '계좌이체',      icon: '🏦', desc: '실시간 계좌이체' },
  { value: 'virtual',  label: '가상계좌',      icon: '📋', desc: '입금 후 자동 확인' },
];

// ────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────

function formatKRW(amount: number): string {
  return `${amount.toLocaleString('ko-KR')}원`;
}

// ────────────────────────────────────────────────────────────
// Component
// ────────────────────────────────────────────────────────────

export default function PayPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { config } = useBrand();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [agreed, setAgreed] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');

  // 브랜드 컬러 매핑
  const isEmerald = config.primaryColor === 'emerald';
  const accentText    = isEmerald ? 'text-emerald-700'  : 'text-indigo-700';
  const accentBg      = isEmerald
    ? 'bg-emerald-600 hover:bg-emerald-700'
    : 'bg-indigo-600 hover:bg-indigo-700';
  const accentBgLight = isEmerald ? 'bg-emerald-300'    : 'bg-indigo-300';
  const accentBorder  = isEmerald ? 'border-emerald-500' : 'border-indigo-500';
  const accentRing    = isEmerald ? 'ring-emerald-400'  : 'ring-indigo-400';
  const accentBadge   = isEmerald
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : 'bg-indigo-50 text-indigo-700 border-indigo-200';

  const course = SAMPLE_COURSES[id] ?? SAMPLE_COURSES['1'];
  const discountAmount = Math.floor(course.originalFee * course.discountRate);
  const finalFee = course.originalFee - discountAmount;

  const handlePayment = async () => {
    if (!agreed) { setError('결제 약관에 동의해주세요.'); return; }
    setIsProcessing(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/payments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        credentials: 'include',
        body: JSON.stringify({
          cohortId: course.cohortId,
          amount: course.discountedPrice,
          method: paymentMethod === 'card' ? 'CARD' : paymentMethod === 'transfer' ? 'BANK_TRANSFER' : 'VIRTUAL_ACCOUNT',
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || '결제에 실패했습니다.');
      }
      setIsProcessing(false);
      router.push('/dashboard?payment=success');
    } catch (err: any) {
      setIsProcessing(false);
      setError(err.message || '결제 처리 중 오류가 발생했습니다.');
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 pb-16">
      {/* ── 상단 뒤로가기 ── */}
      <div className="max-w-lg mx-auto px-4 pt-6">
        <Link
          href={`/courses/${id}`}
          className={`inline-flex items-center gap-1 text-sm font-medium ${accentText} hover:underline`}
        >
          ← 과정 상세로 돌아가기
        </Link>
      </div>

      <div className="max-w-lg mx-auto px-4 mt-4 flex flex-col gap-4">
        {/* ── 페이지 제목 ── */}
        <h1 className="text-2xl font-bold text-gray-900">결제하기</h1>

        {/* ── 과정 요약 ── */}
        <section className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">
            수강 과정
          </h2>
          <p className="text-base font-bold text-gray-900 leading-snug">{course.title}</p>
          <p className="text-sm text-gray-500 mt-1">강사: {course.instructor}</p>
        </section>

        {/* ── 수강료 / 할인 ── */}
        <section className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">
            결제 금액
          </h2>

          {/* 할인 배지 */}
          <div
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border mb-4 ${accentBadge}`}
          >
            🏷️ {course.discountLabel} 자동 적용
          </div>

          <div className="flex flex-col gap-2">
            {/* 원가 (취소선) */}
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-400">정가</span>
              <span className="text-sm text-gray-400 line-through">
                {formatKRW(course.originalFee)}
              </span>
            </div>

            {/* 할인 금액 */}
            <div className="flex items-center justify-between">
              <span className="text-sm text-red-500 font-medium">할인 적용</span>
              <span className="text-sm text-red-500 font-medium">
                − {formatKRW(discountAmount)}
              </span>
            </div>

            {/* 구분선 */}
            <hr className="border-gray-100 my-1" />

            {/* 최종 금액 */}
            <div className="flex items-center justify-between">
              <span className="text-base font-bold text-gray-900">최종 결제금액</span>
              <span className={`text-xl font-extrabold ${accentText}`}>
                {formatKRW(finalFee)}
              </span>
            </div>
          </div>
        </section>

        {/* ── 결제수단 선택 ── */}
        <section className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">
            결제수단 선택
          </h2>
          <div className="flex flex-col gap-2">
            {PAYMENT_METHODS.map((method) => {
              const isSelected = paymentMethod === method.value;
              return (
                <label
                  key={method.value}
                  className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    isSelected
                      ? `${accentBorder} bg-gray-50 ring-2 ${accentRing} ring-offset-1`
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value={method.value}
                    checked={isSelected}
                    onChange={() => setPaymentMethod(method.value)}
                    className="w-4 h-4"
                  />
                  <span className="text-xl">{method.icon}</span>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-900">{method.label}</p>
                    <p className="text-xs text-gray-400">{method.desc}</p>
                  </div>
                  {isSelected && (
                    <span className={`text-xs font-bold ${accentText}`}>선택됨</span>
                  )}
                </label>
              );
            })}
          </div>
        </section>

        {/* ── 동의 체크박스 ── */}
        <section className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded"
            />
            <span className="text-sm text-gray-600 leading-relaxed">
              결제 금액, 과정 정보를 확인하였으며{' '}
              <span className="font-semibold text-gray-900">
                구매조건 및 결제에 동의
              </span>
              합니다.
            </span>
          </label>
        </section>

        {/* ── 에러 메시지 ── */}
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-600"
          >
            {error}
          </p>
        )}

        {/* ── 결제하기 버튼 ── */}
        <button
          onClick={handlePayment}
          disabled={isProcessing}
          className={`w-full py-4 rounded-2xl text-white text-base font-bold transition-colors shadow-md ${
            isProcessing ? accentBgLight : accentBg
          }`}
        >
          {isProcessing ? '결제 처리 중...' : `${formatKRW(finalFee)} 결제하기`}
        </button>

        {/* ── 안내 문구 ── */}
        <p className="text-center text-xs text-gray-400 pb-2">
          결제 완료 후 수강 시작일까지 취소 가능합니다.
        </p>
      </div>
    </main>
  );
}
