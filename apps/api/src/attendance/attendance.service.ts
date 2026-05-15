import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AttendanceStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAttendanceDto } from './dto/create-attendance.dto';

// ── 출석 가중치 ──────────────────────────────────────────────
const ATTENDANCE_WEIGHT: Record<AttendanceStatus, number> = {
  PRESENT: 1,
  LATE:    0.5,
  ABSENT:  0,
  EXCUSED: 0,
};

/** 수료 기준 출석률 */
const COMPLETION_THRESHOLD = 0.8;

// ── 서비스 ───────────────────────────────────────────────────
@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  // ── 1. 출결 등록 (checkIn) ──────────────────────────────
  /**
   * enrollment + session 존재 여부 확인 후 Attendance 생성.
   * @@unique([enrollmentId, sessionId]) 위반 시 409 반환.
   */
  async checkIn(dto: CreateAttendanceDto) {
    // enrollment 존재 확인
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: dto.enrollmentId },
    });
    if (!enrollment) {
      throw new NotFoundException(
        `수강 등록(id: ${dto.enrollmentId})을 찾을 수 없습니다.`,
      );
    }

    // session 존재 확인
    const session = await this.prisma.session.findUnique({
      where: { id: dto.sessionId },
    });
    if (!session) {
      throw new NotFoundException(
        `세션(id: ${dto.sessionId})을 찾을 수 없습니다.`,
      );
    }

    // 중복 출결 확인
    const duplicate = await this.prisma.attendance.findUnique({
      where: {
        enrollmentId_sessionId: {
          enrollmentId: dto.enrollmentId,
          sessionId:    dto.sessionId,
        },
      },
    });
    if (duplicate) {
      throw new ConflictException(
        `이미 출결 기록이 존재합니다. (enrollmentId: ${dto.enrollmentId}, sessionId: ${dto.sessionId})`,
      );
    }

    return this.prisma.attendance.create({
      data: {
        enrollmentId: dto.enrollmentId,
        sessionId:    dto.sessionId,
        status:       dto.status,
        checkedAt:    new Date(),
      },
      include: {
        enrollment: { include: { student: { include: { user: true } } } },
        session:    true,
      },
    });
  }

  // ── 2. 코호트 전체 출결 조회 ─────────────────────────────
  /**
   * cohortId 기준으로 해당 코호트의 모든 수강생 × 모든 세션 출결 반환.
   * 결과를 학생별로 그룹화하여 출석률도 함께 계산.
   */
  async getAttendanceByCohort(cohortId: string) {
    // cohort 존재 확인
    const cohort = await this.prisma.cohort.findUnique({
      where:   { id: cohortId },
      include: { sessions: { orderBy: { sessionNumber: 'asc' } } },
    });
    if (!cohort) {
      throw new NotFoundException(`코호트(id: ${cohortId})를 찾을 수 없습니다.`);
    }

    // 해당 코호트의 모든 출결 레코드 조회
    const attendances = await this.prisma.attendance.findMany({
      where: {
        session: { cohortId },
      },
      include: {
        enrollment: {
          include: {
            student: { include: { user: { select: { id: true, name: true, email: true } } } },
          },
        },
        session: { select: { id: true, sessionNumber: true, title: true, date: true } },
      },
      orderBy: [
        { enrollment: { student: { user: { name: 'asc' } } } },
        { session:    { sessionNumber: 'asc' } },
      ],
    });

    // 학생별 그룹화 + 출석률 계산
    const byStudent = new Map<
      string,
      {
        studentId:   string;
        studentName: string;
        email:       string;
        records:     typeof attendances;
        attendanceRate: number;
        completionEligible: boolean;
      }
    >();

    for (const a of attendances) {
      const { user } = a.enrollment.student;
      if (!byStudent.has(user.id)) {
        byStudent.set(user.id, {
          studentId:          user.id,
          studentName:        user.name,
          email:              user.email,
          records:            [],
          attendanceRate:     0,
          completionEligible: false,
        });
      }
      byStudent.get(user.id)!.records.push(a);
    }

    const totalSessions = cohort.sessions.length;

    const result = Array.from(byStudent.values()).map((entry) => {
      const weightedSum = entry.records.reduce(
        (sum, a) => sum + ATTENDANCE_WEIGHT[a.status],
        0,
      );
      const attendanceRate =
        totalSessions > 0 ? weightedSum / totalSessions : 0;

      return {
        ...entry,
        attendanceRate:     Math.round(attendanceRate * 1000) / 1000,
        completionEligible: attendanceRate >= COMPLETION_THRESHOLD,
      };
    });

    return {
      cohortId,
      totalSessions,
      students: result,
    };
  }

  // ── 3. 학생 개인 출결 조회 ───────────────────────────────
  /**
   * studentId(User.id) 기준으로 해당 학생의 전체 출결 기록 + 코호트별 출석률 반환.
   *
   * [P1-6 수정]
   * 기존: byCohort 루프 안에서 prisma.session.count() 반복 호출 → N+1 쿼리
   * 수정: 출결 조회 후 unique cohortId 목록을 추출하고,
   *       prisma.session.groupBy()로 코호트별 세션 수를 루프 밖 1회 일괄 조회
   */
  async getAttendanceByStudent(studentId: string) {
    // student 존재 확인
    const student = await this.prisma.student.findUnique({
      where:   { userId: studentId },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    if (!student) {
      throw new NotFoundException(`학생(id: ${studentId})을 찾을 수 없습니다.`);
    }

    const attendances = await this.prisma.attendance.findMany({
      where: {
        enrollment: { studentId },
      },
      include: {
        session: {
          include: {
            cohort: { include: { course: { select: { id: true, title: true } } } },
          },
        },
      },
      orderBy: { session: { date: 'asc' } },
    });

    // [P1-6] 루프 밖에서 unique cohortId 추출 후 세션 수 일괄 조회
    const cohortIds = [...new Set(attendances.map((a) => a.session.cohort.id))];

    const sessionCounts = cohortIds.length > 0
      ? await this.prisma.session.groupBy({
          by:    ['cohortId'],
          where: { cohortId: { in: cohortIds } },
          _count: { id: true },
        })
      : [];

    // cohortId → totalSessions 매핑 (O(1) 룩업)
    const sessionCountMap = new Map<string, number>(
      sessionCounts.map((row) => [row.cohortId, row._count.id]),
    );

    // 코호트별 그룹화 + 출석률 계산
    const byCohort = new Map<
      string,
      { cohortId: string; courseTitle: string; records: typeof attendances; totalSessions: number }
    >();

    for (const a of attendances) {
      const { cohort } = a.session;
      if (!byCohort.has(cohort.id)) {
        // [P1-6] prisma.session.count() 루프 내 호출 제거 → 위에서 일괄 조회한 맵 사용
        const totalSessions = sessionCountMap.get(cohort.id) ?? 0;
        byCohort.set(cohort.id, {
          cohortId:     cohort.id,
          courseTitle:  cohort.course.title,
          records:      [],
          totalSessions,
        });
      }
      byCohort.get(cohort.id)!.records.push(a);
    }

    const cohortSummaries = Array.from(byCohort.values()).map((entry) => {
      const weightedSum = entry.records.reduce(
        (sum, a) => sum + ATTENDANCE_WEIGHT[a.status],
        0,
      );
      const attendanceRate =
        entry.totalSessions > 0 ? weightedSum / entry.totalSessions : 0;

      return {
        cohortId:           entry.cohortId,
        courseTitle:        entry.courseTitle,
        totalSessions:      entry.totalSessions,
        attendedSessions:   entry.records.length,
        attendanceRate:     Math.round(attendanceRate * 1000) / 1000,
        completionEligible: attendanceRate >= COMPLETION_THRESHOLD,
        records:            entry.records,
      };
    });

    return {
      studentId:   student.user.id,
      studentName: student.user.name,
      email:       student.user.email,
      cohorts:     cohortSummaries,
    };
  }

  // ── 4. 출결 상태 변경 + audit log ───────────────────────
  /**
   * 출결 레코드의 status를 변경하고 이전/이후 상태를 콘솔 audit log로 기록.
   * (실서비스에서는 AuditLog 테이블 또는 별도 로깅 서비스로 교체)
   */
  async updateAttendance(id: string, status: AttendanceStatus) {
    const existing = await this.prisma.attendance.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(`출결 기록(id: ${id})을 찾을 수 없습니다.`);
    }

    const updated = await this.prisma.attendance.update({
      where: { id },
      data:  { status },
      include: {
        enrollment: { include: { student: { include: { user: { select: { id: true, name: true } } } } } },
        session:    { select: { id: true, sessionNumber: true, title: true } },
      },
    });

    // Audit log (구조화 로그 — 추후 AuditLog 테이블 또는 외부 서비스로 대체)
    console.log(
      JSON.stringify({
        event:        'ATTENDANCE_UPDATED',
        attendanceId: id,
        before:       existing.status,
        after:        status,
        checkedAt:    existing.checkedAt,
        updatedAt:    new Date().toISOString(),
      }),
    );

    return updated;
  }

  // ── 5. 출결 단건 조회 (내부 헬퍼) ───────────────────────
  async findById(id: string) {
    const record = await this.prisma.attendance.findUnique({
      where: { id },
      include: {
        enrollment: { select: { studentId: true } },
      },
    });
    if (!record) {
      throw new NotFoundException(`출결 기록(id: ${id})을 찾을 수 없습니다.`);
    }
    return record;
  }
}
