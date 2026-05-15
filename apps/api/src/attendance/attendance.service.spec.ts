import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { AttendanceStatus } from '@prisma/client';
import { AttendanceService } from './attendance.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAttendanceDto } from './dto/create-attendance.dto';

describe('AttendanceService', () => {
  let service: AttendanceService;

  // PrismaService mock 객체
  const mockPrisma = {
    enrollment: {
      findUnique: jest.fn(),
    },
    session: {
      findUnique: jest.fn(),
      groupBy:    jest.fn(),
    },
    cohort: {
      findUnique: jest.fn(),
    },
    student: {
      findUnique: jest.fn(),
    },
    attendance: {
      create:     jest.fn(),
      findUnique: jest.fn(),
      findMany:   jest.fn(),
      update:     jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<AttendanceService>(AttendanceService);

    // 각 테스트 전 mock 초기화
    jest.clearAllMocks();
  });

  // ──────────────────────────────────────────
  // 출결 체크인
  // ──────────────────────────────────────────

  describe('checkIn', () => {
    const dto: CreateAttendanceDto = {
      enrollmentId: 'enrollment-id-1',
      sessionId:    'session-id-1',
      status:       AttendanceStatus.PRESENT,
    };

    const existingEnrollment = { id: dto.enrollmentId, studentId: 'student-id-1' };
    const existingSession    = { id: dto.sessionId, cohortId: 'cohort-id-1' };

    it('출결 체크인 성공 - PRESENT', async () => {
      // Arrange
      const createdAttendance = {
        id:           'attendance-id-1',
        enrollmentId: dto.enrollmentId,
        sessionId:    dto.sessionId,
        status:       AttendanceStatus.PRESENT,
        checkedAt:    new Date(),
        enrollment:   { student: { user: { id: 'user-id-1', name: '홍길동' } } },
        session:      existingSession,
      };
      mockPrisma.enrollment.findUnique.mockResolvedValue(existingEnrollment);
      mockPrisma.session.findUnique.mockResolvedValue(existingSession);
      mockPrisma.attendance.findUnique.mockResolvedValue(null); // 중복 없음
      mockPrisma.attendance.create.mockResolvedValue(createdAttendance);

      // Act
      const result = await service.checkIn(dto);

      // Assert
      expect(mockPrisma.enrollment.findUnique).toHaveBeenCalledWith({
        where: { id: dto.enrollmentId },
      });
      expect(mockPrisma.session.findUnique).toHaveBeenCalledWith({
        where: { id: dto.sessionId },
      });
      expect(mockPrisma.attendance.findUnique).toHaveBeenCalledWith({
        where: {
          enrollmentId_sessionId: {
            enrollmentId: dto.enrollmentId,
            sessionId:    dto.sessionId,
          },
        },
      });
      expect(mockPrisma.attendance.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            enrollmentId: dto.enrollmentId,
            sessionId:    dto.sessionId,
            status:       AttendanceStatus.PRESENT,
          }),
        }),
      );
      expect(result.status).toBe(AttendanceStatus.PRESENT);
    });

    it('출결 체크인 성공 - LATE', async () => {
      // Arrange
      const lateDto: CreateAttendanceDto = { ...dto, status: AttendanceStatus.LATE };
      const createdAttendance = {
        id:           'attendance-id-2',
        enrollmentId: lateDto.enrollmentId,
        sessionId:    lateDto.sessionId,
        status:       AttendanceStatus.LATE,
        checkedAt:    new Date(),
        enrollment:   { student: { user: { id: 'user-id-1', name: '홍길동' } } },
        session:      existingSession,
      };
      mockPrisma.enrollment.findUnique.mockResolvedValue(existingEnrollment);
      mockPrisma.session.findUnique.mockResolvedValue(existingSession);
      mockPrisma.attendance.findUnique.mockResolvedValue(null);
      mockPrisma.attendance.create.mockResolvedValue(createdAttendance);

      // Act
      const result = await service.checkIn(lateDto);

      // Assert
      expect(mockPrisma.attendance.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: AttendanceStatus.LATE,
          }),
        }),
      );
      expect(result.status).toBe(AttendanceStatus.LATE);
    });

    it('출결 체크인 실패 - 중복 시 ConflictException', async () => {
      // Arrange: 이미 출결 기록이 존재
      const duplicateAttendance = {
        id:           'attendance-id-existing',
        enrollmentId: dto.enrollmentId,
        sessionId:    dto.sessionId,
        status:       AttendanceStatus.PRESENT,
      };
      mockPrisma.enrollment.findUnique.mockResolvedValue(existingEnrollment);
      mockPrisma.session.findUnique.mockResolvedValue(existingSession);
      mockPrisma.attendance.findUnique.mockResolvedValue(duplicateAttendance);

      // Act & Assert
      await expect(service.checkIn(dto)).rejects.toThrow(ConflictException);
      expect(mockPrisma.attendance.create).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────
  // 기수별 출결 조회
  // ──────────────────────────────────────────

  describe('getAttendanceByCohort', () => {
    const cohortId = 'cohort-id-1';

    it('기수별 출결 조회', async () => {
      // Arrange: 2개 세션, 학생 1명
      const cohort = {
        id:       cohortId,
        sessions: [
          { id: 'session-id-1', sessionNumber: 1 },
          { id: 'session-id-2', sessionNumber: 2 },
        ],
      };
      const attendances = [
        {
          id:           'att-1',
          status:       AttendanceStatus.PRESENT,
          enrollment:   {
            student: {
              user: { id: 'user-id-1', name: '홍길동', email: 'hong@test.com' },
            },
          },
          session: { id: 'session-id-1', sessionNumber: 1, title: '1회차', date: new Date() },
        },
        {
          id:           'att-2',
          status:       AttendanceStatus.LATE,
          enrollment:   {
            student: {
              user: { id: 'user-id-1', name: '홍길동', email: 'hong@test.com' },
            },
          },
          session: { id: 'session-id-2', sessionNumber: 2, title: '2회차', date: new Date() },
        },
      ];
      mockPrisma.cohort.findUnique.mockResolvedValue(cohort);
      mockPrisma.attendance.findMany.mockResolvedValue(attendances);

      // Act
      const result = await service.getAttendanceByCohort(cohortId);

      // Assert
      expect(mockPrisma.cohort.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: cohortId } }),
      );
      expect(mockPrisma.attendance.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { session: { cohortId } },
        }),
      );
      expect(result.cohortId).toBe(cohortId);
      expect(result.totalSessions).toBe(2);
      expect(result.students).toHaveLength(1);

      // 출석률: PRESENT(1) + LATE(0.5) = 1.5 / 2 = 0.75
      expect(result.students[0].attendanceRate).toBe(0.75);
    });
  });

  // ──────────────────────────────────────────
  // 학생별 출결 조회 - 출석률 계산 확인
  // ──────────────────────────────────────────

  describe('getAttendanceByStudent', () => {
    const studentId = 'user-id-1';

    it('학생별 출결 조회 - 출석률 계산 확인 (출석=1, 지각=0.5)', async () => {
      // Arrange: 총 2세션, PRESENT 1번 + LATE 1번
      const student = {
        userId: studentId,
        user:   { id: studentId, name: '홍길동', email: 'hong@test.com' },
      };
      const cohortId = 'cohort-id-1';
      const attendances = [
        {
          id:     'att-1',
          status: AttendanceStatus.PRESENT,
          session: {
            id:     'session-id-1',
            cohort: {
              id:     cohortId,
              course: { id: 'course-id-1', title: '자바 기초 과정' },
            },
          },
        },
        {
          id:     'att-2',
          status: AttendanceStatus.LATE,
          session: {
            id:     'session-id-2',
            cohort: {
              id:     cohortId,
              course: { id: 'course-id-1', title: '자바 기초 과정' },
            },
          },
        },
      ];
      // groupBy: cohortId당 세션 수 2
      const sessionCounts = [{ cohortId, _count: { id: 2 } }];

      mockPrisma.student.findUnique.mockResolvedValue(student);
      mockPrisma.attendance.findMany.mockResolvedValue(attendances);
      mockPrisma.session.groupBy.mockResolvedValue(sessionCounts);

      // Act
      const result = await service.getAttendanceByStudent(studentId);

      // Assert
      expect(mockPrisma.student.findUnique).toHaveBeenCalledWith({
        where:   { userId: studentId },
        include: { user: { select: { id: true, name: true, email: true } } },
      });
      expect(result.studentId).toBe(studentId);
      expect(result.cohorts).toHaveLength(1);

      const cohortSummary = result.cohorts[0];
      expect(cohortSummary.totalSessions).toBe(2);
      // PRESENT(1) + LATE(0.5) = 1.5 / 2 = 0.75
      expect(cohortSummary.attendanceRate).toBe(0.75);
      // 0.75 < 0.8 → 수료 기준 미달
      expect(cohortSummary.completionEligible).toBe(false);
    });
  });

  // ──────────────────────────────────────────
  // 출결 상태 변경
  // ──────────────────────────────────────────

  describe('updateAttendance', () => {
    const attendanceId = 'attendance-id-1';

    it('출결 상태 변경 성공', async () => {
      // Arrange
      const existingAttendance = {
        id:        attendanceId,
        status:    AttendanceStatus.ABSENT,
        checkedAt: new Date(),
      };
      const updatedAttendance = {
        id:     attendanceId,
        status: AttendanceStatus.PRESENT,
        enrollment: {
          student: { user: { id: 'user-id-1', name: '홍길동' } },
        },
        session: { id: 'session-id-1', sessionNumber: 1, title: '1회차' },
      };

      mockPrisma.attendance.findUnique.mockResolvedValue(existingAttendance);
      mockPrisma.attendance.update.mockResolvedValue(updatedAttendance);

      // Suppress console.log from audit log
      jest.spyOn(console, 'log').mockImplementation(() => {});

      // Act
      const result = await service.updateAttendance(attendanceId, AttendanceStatus.PRESENT);

      // Assert
      expect(mockPrisma.attendance.findUnique).toHaveBeenCalledWith({
        where: { id: attendanceId },
      });
      expect(mockPrisma.attendance.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: attendanceId },
          data:  { status: AttendanceStatus.PRESENT },
        }),
      );
      expect(result.status).toBe(AttendanceStatus.PRESENT);
    });
  });
});
