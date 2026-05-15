'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

// ─── 타입 정의 ────────────────────────────────────────────────────────────────

type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused' | 'none';
type ApiStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED';

interface ApiAttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  courseTitle: string;
  cohortLabel?: string;
  sessionIndex: number;
  status: ApiStatus;
  date?: string;
}

interface Student {
  id: string;
  name: string;
}

interface Cohort {
  id: string;
  label: string;
  sessions: number;
}

type AttendanceRecord = Record<string, AttendanceStatus[]>;

// ─── 상수 정의 ────────────────────────────────────────────────────────────────

const STATUS_MAP: Record<ApiStatus, AttendanceStatus> = {
  PRESENT: 'present',
  LATE: 'late',
  ABSENT: 'absent',
  EXCUSED: 'excused',
};

const STATUS_NEXT: Record<AttendanceStatus, AttendanceStatus> = {
  none: 'present',
  present: 'late',
  late: 'absent',
  absent: 'excused',
  excused: 'present',
};

const STATUS_DISPLAY: Record<
  AttendanceStatus,
  { icon: string; label: string; cellClass: string }
> = {
  present: {
    icon: '✅',
    label: '출석',
    cellClass: 'bg-green-50 text-green-700 hover:bg-green-100',
  },
  late: {
    icon: '⏰',
    label: '지각',
    cellClass: 'bg-yellow-50 text-yellow-700 hover:bg-yellow-100',
  },
  absent: {
    icon: '❌',
    label: '결석',
    cellClass: 'bg-red-50 text-red-700 hover:bg-red-100',
  },
  excused: {
    icon: '🔷',
    label: '공결',
    cellClass: 'bg-blue-50 text-blue-700 hover:bg-blue-100',
  },
  none: {
    icon: '-',
    label: '미기록',
    cellClass: 'bg-gray-50 text-gray-400 hover:bg-gray-100',
  },
};

// ─── 출석률 계산 ──────────────────────────────────────────────────────────────

function calcRate(statuses: AttendanceStatus[]): number {
  const recorded = statuses.filter((s) => s !== 'none');
  if (recorded.length === 0) return 0;
  const score = recorded.reduce((sum, s) => {
    if (s === 'present') return sum + 1;
    if (s === 'late') return sum + 0.5;
    return sum;
  }, 0);
  return Math.round((score / recorded.length) * 100);
}

// ─── API 응답 → 내부 상태 변환 ────────────────────────────────────────────────

function buildCohortData(records: ApiAttendanceRecord[]): {
  cohorts: Cohort[];
  students: Student[];
  attendanceByCohorId: Record<string, AttendanceRecord>;
} {
  // 기수 목록 수집
  const cohortMap = new Map<string, { label: string; maxSession: number }>();
  // 학생 목록 수집
  const studentMap = new Map<string, string>(); // id → name

  for (const r of records) {
    const cohortId = r.cohortLabel ?? r.courseTitle;
    const existing = cohortMap.get(cohortId);
    cohortMap.set(cohortId, {
      label: cohortId,
      maxSession: Math.max(existing?.maxSession ?? 0, r.sessionIndex + 1),
    });
    studentMap.set(r.studentId, r.studentName);
  }

  const cohorts: Cohort[] = Array.from(cohortMap.entries()).map(([id, v]) => ({
    id,
    label: v.label,
    sessions: v.maxSession,
  }));

  const students: Student[] = Array.from(studentMap.entries()).map(([id, name]) => ({
    id,
    name,
  }));

  // 기수별 출결 데이터 구성
  const attendanceByCohorId: Record<string, AttendanceRecord> = {};
  for (const cohort of cohorts) {
    const record: AttendanceRecord = {};
    for (const student of students) {
      record[student.id] = Array.from({ length: cohort.sessions }, () => 'none' as AttendanceStatus);
    }
    const cohortRecords = records.filter(
      (r) => (r.cohortLabel ?? r.courseTitle) === cohort.id
    );
    for (const r of cohortRecords) {
      if (record[r.studentId] && r.sessionIndex < cohort.sessions) {
        record[r.studentId][r.sessionIndex] = STATUS_MAP[r.status] ?? 'none';
      }
    }
    attendanceByCohorId[cohort.id] = record;
  }

  return { cohorts, students, attendanceByCohorId };
}

// ─── 컴포넌트 ─────────────────────────────────────────────────────────────────

export default function AttendancePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedCohortId, setSelectedCohortId] = useState<string>('');
  const [records, setRecords] = useState<Record<string, AttendanceRecord>>({});

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.replace('/admin/login');
      return;
    }

    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? '';
    fetch(`${apiUrl}/attendance`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`서버 오류: ${res.status}`);
        return res.json() as Promise<ApiAttendanceRecord[]>;
      })
      .then((data) => {
        const { cohorts: c, students: s, attendanceByCohorId } = buildCohortData(data);
        setCohorts(c);
        setStudents(s);
        setRecords(attendanceByCohorId);
        if (c.length > 0) setSelectedCohortId(c[0].id);
        setLoading(false);
      })
      .catch((err: Error) => {
        setError(err.message);
        setLoading(false);
      });
  }, [router]);

  const cohort = cohorts.find((c) => c.id === selectedCohortId);
  const currentRecord = selectedCohortId ? records[selectedCohortId] : {};

  const handleCellClick = (studentId: string, sessionIdx: number) => {
    const current = currentRecord[studentId][sessionIdx];
    const next = STATUS_NEXT[current];
    setRecords((prev) => ({
      ...prev,
      [selectedCohortId]: {
        ...prev[selectedCohortId],
        [studentId]: prev[selectedCohortId][studentId].map((s, i) =>
          i === sessionIdx ? next : s
        ),
      },
    }));
  };

  return (
    <div className="space-y-6">
      {/* 페이지 헤더 */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">출결 관리</h1>
        <p className="mt-1 text-sm text-gray-500">
          {loading
            ? '출결 데이터를 불러오는 중…'
            : error
              ? '출결 데이터를 불러오지 못했습니다.'
              : '기수별 학생 출결 현황을 관리합니다. 셀을 클릭하여 출결 상태를 변경할 수 있습니다.'}
        </p>
      </div>

      {/* 로딩 상태 */}
      {loading && (
        <p className="text-center text-gray-400 py-16 text-base">
          출결 데이터를 불러오는 중입니다…
        </p>
      )}

      {/* 에러 상태 */}
      {!loading && error && (
        <p className="text-center text-red-500 py-16 text-base">
          출결 데이터를 불러오지 못했습니다. ({error})
        </p>
      )}

      {/* 빈 상태 */}
      {!loading && !error && cohorts.length === 0 && (
        <p className="text-center text-gray-400 py-16 text-base">
          등록된 출결 데이터가 없습니다.
        </p>
      )}

      {/* 데이터 로드 완료 */}
      {!loading && !error && cohorts.length > 0 && (
        <>
          {/* 기수 선택 */}
          <div className="flex items-center gap-3">
            <label
              htmlFor="cohort-select"
              className="text-sm font-medium text-gray-700 whitespace-nowrap"
            >
              기수 선택
            </label>
            <select
              id="cohort-select"
              value={selectedCohortId}
              onChange={(e) => setSelectedCohortId(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            >
              {cohorts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* 범례 */}
          <div className="flex flex-wrap gap-3">
            {(Object.keys(STATUS_DISPLAY) as AttendanceStatus[])
              .filter((s) => s !== 'none')
              .map((status) => {
                const d = STATUS_DISPLAY[status];
                return (
                  <span
                    key={status}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${d.cellClass}`}
                  >
                    {d.icon} {d.label}
                  </span>
                );
              })}
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-gray-50 text-gray-400">
              - 미기록
            </span>
          </div>

          {/* 출결 테이블 */}
          {cohort && (
            <div className="bg-white rounded-xl shadow overflow-x-auto">
              <table className="min-w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="sticky left-0 z-10 bg-gray-50 px-4 py-3 text-left font-semibold text-gray-600 min-w-[100px]">
                      학생
                    </th>
                    {Array.from({ length: cohort.sessions }, (_, i) => (
                      <th
                        key={i}
                        className="px-3 py-3 text-center font-semibold text-gray-600 min-w-[68px]"
                      >
                        {i + 1}회차
                      </th>
                    ))}
                    <th className="px-4 py-3 text-center font-semibold text-gray-600 min-w-[130px]">
                      출석률
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student, rowIdx) => {
                    const statuses = currentRecord[student.id] ?? [];
                    const rate = calcRate(statuses);
                    const isPass = rate >= 80;

                    return (
                      <tr
                        key={student.id}
                        className={`border-b border-gray-100 ${rowIdx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}
                      >
                        {/* 학생 이름 */}
                        <td className="sticky left-0 z-10 bg-inherit px-4 py-3 font-medium text-gray-800 whitespace-nowrap">
                          {student.name}
                        </td>

                        {/* 출결 셀 */}
                        {statuses.map((status, sessionIdx) => {
                          const d = STATUS_DISPLAY[status];
                          return (
                            <td key={sessionIdx} className="px-1 py-1 text-center">
                              <button
                                onClick={() => handleCellClick(student.id, sessionIdx)}
                                title={`${student.name} ${sessionIdx + 1}회차 - ${d.label} (클릭하여 변경)`}
                                className={`w-14 h-10 rounded-lg text-base font-medium transition-colors cursor-pointer select-none ${d.cellClass}`}
                              >
                                {d.icon}
                              </button>
                            </td>
                          );
                        })}

                        {/* 출석률 */}
                        <td className="px-4 py-3 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <span className="text-base font-bold text-gray-800">{rate}%</span>
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                                isPass
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-red-100 text-red-600'
                              }`}
                            >
                              {isPass ? '수료기준 충족' : '미충족'}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* 하단 요약 */}
          {cohort && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {(['present', 'late', 'absent', 'excused'] as AttendanceStatus[]).map((status) => {
                const d = STATUS_DISPLAY[status];
                const count = students.reduce(
                  (sum, student) =>
                    sum + (currentRecord[student.id] ?? []).filter((s) => s === status).length,
                  0
                );
                return (
                  <div key={status} className={`rounded-xl p-4 ${d.cellClass}`}>
                    <p className="text-sm font-medium">
                      {d.icon} {d.label}
                    </p>
                    <p className="text-2xl font-bold mt-1">{count}건</p>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
