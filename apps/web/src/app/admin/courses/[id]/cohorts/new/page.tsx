'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';

export default function NewCohortPage() {
  const { id: courseId } = useParams<{ id: string }>();
  const router = useRouter();

  const [cohortNumber, setCohortNumber] = useState('');
  const [capacity, setCapacity] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [instructorId, setInstructorId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) router.replace('/admin/login');
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!cohortNumber || !capacity || !startDate || !endDate || !instructorId) {
      setError('모든 필드를 입력해주세요.');
      return;
    }
    if (new Date(endDate) <= new Date(startDate)) {
      setError('종료일은 시작일보다 이후여야 합니다.');
      return;
    }

    setLoading(true);
    const token = localStorage.getItem('token');
    if (!token) { router.replace('/admin/login'); return; }

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/courses/${courseId}/cohorts`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            cohortNumber: Number(cohortNumber),
            capacity: Number(capacity),
            startDate,
            endDate,
            instructorId,
          }),
        }
      );

      if (!res.ok) {
        if (res.status === 401) { router.replace('/admin/login'); return; }
        const data = await res.json().catch(() => null);
        setError(data?.message || '기수 추가에 실패했습니다.');
        return;
      }

      router.push(`/admin/courses/${courseId}`);
    } catch {
      setError('서버와 통신 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const inputCls = 'w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500';

  return (
    <div>
      <div className="mb-6">
        <button onClick={() => router.push(`/admin/courses/${courseId}`)} className="text-sm text-indigo-600 hover:underline">← 과정 상세로 돌아가기</button>
        <h1 className="text-2xl font-bold text-gray-900 mt-2">기수 추가</h1>
      </div>

      <div className="max-w-2xl bg-white rounded-xl shadow-sm border border-gray-200 p-8">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">기수 번호 <span className="text-red-500">*</span></label>
            <input type="number" min="1" value={cohortNumber} onChange={e => setCohortNumber(e.target.value)} placeholder="예: 1" className={inputCls} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">정원 <span className="text-red-500">*</span></label>
            <input type="number" min="1" value={capacity} onChange={e => setCapacity(e.target.value)} placeholder="예: 20" className={inputCls} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">시작일 <span className="text-red-500">*</span></label>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">종료일 <span className="text-red-500">*</span></label>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">강사 ID <span className="text-red-500">*</span></label>
            <input type="text" value={instructorId} onChange={e => setInstructorId(e.target.value)} placeholder="강사 사용자 ID" className={inputCls} />
          </div>

          {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{error}</p>}

          <div className="flex gap-3 pt-2">
            <button type="submit" disabled={loading} className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium py-2 px-4 rounded-md text-sm transition-colors">
              {loading ? '저장 중...' : '기수 추가'}
            </button>
            <button type="button" onClick={() => router.push(`/admin/courses/${courseId}`)} className="flex-1 bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 font-medium py-2 px-4 rounded-md text-sm transition-colors">
              취소
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
