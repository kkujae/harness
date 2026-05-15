'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';

// ────────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────────

type StudentLevel = '입문' | '기초' | '중급' | '고급';

interface CourseHistory {
  id: string;
  courseName: string;
  cohort: string;
  period: string;
  status: '수료' | '수강중' | '중도포기';
}

interface AttendanceRecord {
  date: string;
  status: '출석' | '결석' | '지각' | '조퇴';
  note?: string;
}

interface GradeRecord {
  subject: string;
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
}

interface PaymentRecord {
  id: string;
  date: string;
  amount: number;
  method: '카드' | '계좌이체' | '현금';
  status: '완료' | '미납' | '환불';
  description: string;
}

interface ApiStudent {
  id: string;
  name: string;
  email: string;
  phone?: string;
  level: string;
  registeredAt: string;
  brandCode?: string;
  courseHistory?: CourseHistory[];
  attendanceRecords?: AttendanceRecord[];
  gradeRecords?: GradeRecord[];
  paymentRecords?: PaymentRecord[];
}

interface Student {
  id: string;
  name: string;
  email: string;
  phone: string;
  level: StudentLevel;
  registeredAt: string;
  brandCode: string;
  courseHistory: CourseHistory[];
  attendanceRecords: AttendanceRecord[];
  gradeRecords: GradeRecord[];
  paymentRecords: PaymentRecord[];
}

// ────────────────────────────────────────────────────────────
// Enum mappings
// ────────────────────────────────────────────────────────────

const API_LEVEL_MAP: Record<string, StudentLevel> = {
  BEGINNER: '입문',
  BASIC: '기초',
  INTERMEDIATE: '중급',
  ADVANCED: '고급',
};

function mapApiStudent(s: ApiStudent): Student {
  return {
    id: s.id,
    name: s.name,
    email: s.email,
    phone: s.phone ?? '-',
    level: (API_LEVEL_MAP[s.level] ?? s.level) as StudentLevel,
    registeredAt: s.registeredAt,
    brandCode: s.brandCode ?? '',
    courseHistory: s.courseHistory ?? [],
    attendanceRecords: s.attendanceRecords ?? [],
    gradeRecords: s.gradeRecords ?? [],
    paymentRecords: s.paymentRecords ?? [],
  };
}

// ────────────────────────────────────────────────────────────
// Style maps
// ────────────────────────────────────────────────────────────

const LEVEL_STYLES: Record<StudentLevel, string> = {
  입문: 'bg-gray-100 text-gray-600',
  기초: 'bg-blue-100 text-blue-700',
  중급: 'bg-indigo-100 text-indigo-700',
  고급: 'bg-purple-100 text-purple-700',
};

const COURSE_STATUS_STYLES: Record<CourseHistory['status'], string> = {
  수료: 'bg-green-100 text-green-700',
  수강중: 'bg-blue-100 text-blue-700',
  중도포기: 'bg-red-100 text-red-600',
};

const ATTENDANCE_STATUS_STYLES: Record<AttendanceRecord['status'], string> = {
  출석: 'bg-green-100 text-green-700',
  결석: 'bg-red-100 text-red-600',
  지각: 'bg-yellow-100 text-yellow-700',
  조퇴: 'bg-orange-100 text-orange-600',
};

const PAYMENT_STATUS_STYLES: Record<PaymentRecord['status'], string> = {
  완료: 'bg-green-100 text-green-700',
  미납: 'bg-red-100 text-red-600',
  환불: 'bg-gray-100 text-gray-500',
};

type ModalTab = '수강' | '출결' | '성적' | '결제';

// ────────────────────────────────────────────────────────────
// Component
// ────────────────────────────────────────────────────────────

export default function StudentsPage() {
  const router = useRouter();

  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [brandFilter, setBrandFilter] = useState('');

  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [activeTab, setActiveTab] = useState<ModalTab>('수강');

  // ── API 호출 ──
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.replace('/admin/login');
      return;
    }

    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? '';
    fetch(`${apiUrl}/students`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`서버 오류: ${res.status}`);
        return res.json() as Promise<ApiStudent[]>;
      })
      .then((data) => {
        setStudents(data.map(mapApiStudent));
        setLoading(false);
      })
      .catch((err: Error) => {
        setError(err.message);
        setLoading(false);
      });
  }, [router]);

  // ── brandCode 보유 여부 판단 (필터 UI 표시 조건) ──
  const hasBrandCode = students.some((s) => s.brandCode !== '');

  // ── 유일한 brandCode 목록 ──
  const brandCodes = useMemo(
    () => Array.from(new Set(students.map((s) => s.brandCode).filter(Boolean))).sort(),
    [students],
  );

  // ── 검색 + 브랜드 필터 ──
  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const matchSearch =
        !q || s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q);
      const matchBrand = !brandFilter || s.brandCode === brandFilter;
      return matchSearch && matchBrand;
    });
  }, [students, searchQuery, brandFilter]);

  // ── 핸들러 ──
  const handleRegister = () => {
    alert('학생 등록 기능은 준비 중입니다.');
  };

  const handleRowClick = (student: Student) => {
    setSelectedStudent(student);
    setActiveTab('수강');
  };

  const handleCloseModal = () => {
    setSelectedStudent(null);
  };

  return (
    <div>
      {/* ── 헤더 ── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">학생 관리</h1>
          <p className="text-sm text-gray-500 mt-1">
            {loading
              ? '학생 목록을 불러오는 중…'
              : error
                ? '학생 목록을 불러오지 못했습니다.'
                : `총 ${students.length}명의 학생이 등록되어 있습니다.`}
          </p>
        </div>
        <button
          onClick={handleRegister}
          className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors"
        >
          + 학생 등록
        </button>
      </div>

      {/* ── 검색 + 브랜드 필터 ── */}
      <div className="flex items-center gap-3 mb-4">
        <input
          type="text"
          placeholder="이름 또는 이메일로 검색..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-80 px-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
        />
        {/* brandCode가 하나라도 있을 때만 필터 드롭다운 표시 */}
        {hasBrandCode && (
          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="px-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
          >
            <option value="">전체 브랜드</option>
            {brandCodes.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* ── 로딩 상태 ── */}
      {loading && (
        <p className="text-center text-gray-400 py-16 text-base">
          학생 목록을 불러오는 중입니다…
        </p>
      )}

      {/* ── 에러 상태 ── */}
      {!loading && error && (
        <p className="text-center text-red-500 py-16 text-base">
          학생 목록을 불러오지 못했습니다. ({error})
        </p>
      )}

      {/* ── 빈 상태 ── */}
      {!loading && !error && students.length === 0 && (
        <p className="text-center text-gray-400 py-16 text-base">
          등록된 학생이 없습니다.
        </p>
      )}

      {/* ── 학생 테이블 ── */}
      {!loading && !error && students.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                {['이름', '이메일', '레벨', '등록일', ...(hasBrandCode ? ['브랜드'] : [])].map(
                  (col) => (
                    <th
                      key={col}
                      className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                    >
                      {col}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td
                    colSpan={hasBrandCode ? 5 : 4}
                    className="px-6 py-12 text-center text-sm text-gray-400"
                  >
                    검색 결과가 없습니다.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student) => (
                  <tr
                    key={student.id}
                    onClick={() => handleRowClick(student)}
                    className="hover:bg-indigo-50 cursor-pointer transition-colors"
                  >
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">{student.name}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{student.email}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${LEVEL_STYLES[student.level] ?? 'bg-gray-100 text-gray-600'}`}
                      >
                        {student.level}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">{student.registeredAt}</td>
                    {hasBrandCode && (
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {student.brandCode || '-'}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ── 상세 모달 ── */}
      {selectedStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-[780px] max-h-[80vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 모달 헤더 */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <div>
                <h2 className="text-lg font-bold text-gray-900">{selectedStudent.name}</h2>
                <p className="text-sm text-gray-500 mt-0.5">
                  {selectedStudent.email}
                  {selectedStudent.phone !== '-' && ` · ${selectedStudent.phone}`}
                </p>
              </div>
              <button
                onClick={handleCloseModal}
                className="text-gray-400 hover:text-gray-700 transition-colors text-2xl leading-none"
              >
                ×
              </button>
            </div>

            {/* 탭 네비게이션 */}
            <div className="flex border-b border-gray-200 px-6">
              {(['수강', '출결', '성적', '결제'] as ModalTab[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === tab
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* 탭 콘텐츠 */}
            <div className="overflow-y-auto flex-1 p-6">

              {/* ── 수강 탭 ── */}
              {activeTab === '수강' && (
                <>
                  {selectedStudent.courseHistory.length === 0 ? (
                    <p className="text-center text-gray-400 py-8 text-sm">수강 이력이 없습니다.</p>
                  ) : (
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          {['과정명', '기수', '수강 기간', '상태'].map((col) => (
                            <th
                              key={col}
                              className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {selectedStudent.courseHistory.map((c) => (
                          <tr key={c.id}>
                            <td className="px-4 py-3 text-sm text-gray-900">{c.courseName}</td>
                            <td className="px-4 py-3 text-sm text-gray-600">{c.cohort}</td>
                            <td className="px-4 py-3 text-sm text-gray-600">{c.period}</td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${COURSE_STATUS_STYLES[c.status]}`}
                              >
                                {c.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </>
              )}

              {/* ── 출결 탭 ── */}
              {activeTab === '출결' && (
                <>
                  {selectedStudent.attendanceRecords.length === 0 ? (
                    <p className="text-center text-gray-400 py-8 text-sm">출결 기록이 없습니다.</p>
                  ) : (
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          {['날짜', '상태', '비고'].map((col) => (
                            <th
                              key={col}
                              className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {selectedStudent.attendanceRecords.map((a, idx) => (
                          <tr key={idx}>
                            <td className="px-4 py-3 text-sm text-gray-900">{a.date}</td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${ATTENDANCE_STATUS_STYLES[a.status]}`}
                              >
                                {a.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-500">{a.note ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </>
              )}

              {/* ── 성적 탭 ── */}
              {activeTab === '성적' && (
                <>
                  {selectedStudent.gradeRecords.length === 0 ? (
                    <p className="text-center text-gray-400 py-8 text-sm">성적 기록이 없습니다.</p>
                  ) : (
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          {['과목', '점수', '등급'].map((col) => (
                            <th
                              key={col}
                              className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {selectedStudent.gradeRecords.map((g, idx) => (
                          <tr key={idx}>
                            <td className="px-4 py-3 text-sm text-gray-900">{g.subject}</td>
                            <td className="px-4 py-3 text-sm text-gray-600">{g.score}점</td>
                            <td className="px-4 py-3 text-sm font-semibold text-gray-700">
                              {g.grade}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </>
              )}

              {/* ── 결제 탭 ── */}
              {activeTab === '결제' && (
                <>
                  {selectedStudent.paymentRecords.length === 0 ? (
                    <p className="text-center text-gray-400 py-8 text-sm">결제 기록이 없습니다.</p>
                  ) : (
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          {['날짜', '금액', '결제수단', '상태', '내역'].map((col) => (
                            <th
                              key={col}
                              className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {selectedStudent.paymentRecords.map((p) => (
                          <tr key={p.id}>
                            <td className="px-4 py-3 text-sm text-gray-900">{p.date}</td>
                            <td className="px-4 py-3 text-sm text-gray-900 font-medium">
                              {p.amount.toLocaleString()}원
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-600">{p.method}</td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${PAYMENT_STATUS_STYLES[p.status]}`}
                              >
                                {p.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-500">{p.description}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </>
              )}
            </div>

            {/* 모달 푸터 */}
            <div className="px-6 py-4 border-t border-gray-200 flex justify-end">
              <button
                onClick={handleCloseModal}
                className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
