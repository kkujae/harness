import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { CourseService } from './course.service';
import { PrismaService } from '../prisma/prisma.service';
import { CohortStatus, CourseType, Level } from '@prisma/client';
import { CreateCourseDto } from './dto/create-course.dto';
import { CreateCohortDto } from './dto/create-cohort.dto';

describe('CourseService', () => {
  let service: CourseService;

  // PrismaService mock 객체
  const mockPrisma = {
    course: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    cohort: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CourseService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<CourseService>(CourseService);

    // 각 테스트 전 mock 초기화
    jest.clearAllMocks();
  });

  // ──────────────────────────────────────────
  // 과정 생성
  // ──────────────────────────────────────────

  describe('createCourse', () => {
    it('과정 생성 성공', async () => {
      // Arrange
      const dto: CreateCourseDto = {
        title: '자바 기초 과정',
        level: Level.BEGINNER,
        type: CourseType.REGULAR,
        description: '자바 프로그래밍 기초를 배웁니다.',
        brandCode: 'JAVA-001',
      };
      const createdCourse = {
        id: 'course-id-1',
        ...dto,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockPrisma.course.create.mockResolvedValue(createdCourse);

      // Act
      const result = await service.createCourse(dto);

      // Assert
      expect(mockPrisma.course.create).toHaveBeenCalledWith({
        data: {
          title: dto.title,
          level: dto.level,
          type: dto.type,
          description: dto.description,
          brandCode: dto.brandCode,
        },
      });
      expect(result).toEqual(createdCourse);
    });
  });

  // ──────────────────────────────────────────
  // 과정 목록 조회
  // ──────────────────────────────────────────

  describe('findAllCourses', () => {
    it('과정 목록 조회 - 필터 없음', async () => {
      // Arrange
      const courses = [
        { id: 'course-1', title: '자바 기초', level: Level.BEGINNER, type: CourseType.REGULAR },
        { id: 'course-2', title: '파이썬 기초', level: Level.BEGINNER, type: CourseType.REGULAR },
      ];
      mockPrisma.course.findMany.mockResolvedValue(courses);

      // Act
      const result = await service.findAllCourses();

      // Assert
      expect(mockPrisma.course.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { title: 'asc' },
      });
      expect(result).toEqual(courses);
      expect(result).toHaveLength(2);
    });
  });

  // ──────────────────────────────────────────
  // 과정 상세 조회
  // ──────────────────────────────────────────

  describe('findCourseById', () => {
    it('과정 상세 조회 - cohorts 포함', async () => {
      // Arrange
      const courseWithCohorts = {
        id: 'course-id-1',
        title: '자바 기초 과정',
        level: Level.BEGINNER,
        type: CourseType.REGULAR,
        cohorts: [
          {
            id: 'cohort-id-1',
            cohortNumber: 1,
            status: CohortStatus.RECRUITING,
            instructor: { user: { name: '김강사' } },
          },
        ],
      };
      mockPrisma.course.findUnique.mockResolvedValue(courseWithCohorts);

      // Act
      const result = await service.findCourseById('course-id-1');

      // Assert
      expect(mockPrisma.course.findUnique).toHaveBeenCalledWith({
        where: { id: 'course-id-1' },
        include: {
          cohorts: {
            include: {
              instructor: { include: { user: true } },
            },
            orderBy: { cohortNumber: 'asc' },
          },
        },
      });
      expect(result).toEqual(courseWithCohorts);
      expect(result.cohorts).toHaveLength(1);
    });

    it('과정 상세 조회 실패 - 없는 ID 시 NotFoundException', async () => {
      // Arrange
      mockPrisma.course.findUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.findCourseById('non-existent-id')).rejects.toThrow(NotFoundException);
      await expect(service.findCourseById('non-existent-id')).rejects.toThrow(
        /non-existent-id/,
      );
    });
  });

  // ──────────────────────────────────────────
  // 기수 생성
  // ──────────────────────────────────────────

  describe('createCohort', () => {
    it('기수 생성 성공 - Session 자동 생성 확인', async () => {
      // Arrange: 5일(월~금) 기간의 기수 생성
      const courseId = 'course-id-1';
      const existingCourse = {
        id: courseId,
        title: '자바 기초 과정',
      };
      const dto: CreateCohortDto = {
        cohortNumber: 1,
        capacity: 20,
        startDate: '2025-06-02', // 월요일
        endDate: '2025-06-06',   // 금요일 (5 평일)
        instructorId: 'instructor-id-1',
      };

      const createdCohort = {
        id: 'cohort-id-1',
        courseId,
        cohortNumber: 1,
        capacity: 20,
        status: CohortStatus.RECRUITING,
        sessions: [
          { sessionNumber: 1, title: '자바 기초 과정 1기 1회차', date: new Date('2025-06-02') },
          { sessionNumber: 2, title: '자바 기초 과정 1기 2회차', date: new Date('2025-06-03') },
          { sessionNumber: 3, title: '자바 기초 과정 1기 3회차', date: new Date('2025-06-04') },
          { sessionNumber: 4, title: '자바 기초 과정 1기 4회차', date: new Date('2025-06-05') },
          { sessionNumber: 5, title: '자바 기초 과정 1기 5회차', date: new Date('2025-06-06') },
        ],
        instructor: { user: { name: '김강사' } },
      };

      mockPrisma.course.findUnique.mockResolvedValue(existingCourse);
      mockPrisma.cohort.create.mockResolvedValue(createdCohort);

      // Act
      const result = await service.createCohort(courseId, dto);

      // Assert: 과정 존재 확인 호출
      expect(mockPrisma.course.findUnique).toHaveBeenCalledWith({
        where: { id: courseId },
      });

      // Assert: cohort.create 호출 시 sessions.create 포함 여부
      expect(mockPrisma.cohort.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            courseId,
            cohortNumber: 1,
            capacity: 20,
            status: CohortStatus.RECRUITING,
            sessions: expect.objectContaining({
              create: expect.arrayContaining([
                expect.objectContaining({ sessionNumber: 1 }),
              ]),
            }),
          }),
        }),
      );

      // Assert: Session이 5개 생성되었음 (월~금)
      const createCall = mockPrisma.cohort.create.mock.calls[0][0];
      expect(createCall.data.sessions.create).toHaveLength(5);

      // Assert: 반환값에 sessions 포함
      expect(result.sessions).toHaveLength(5);
      expect(result.sessions[0]).toMatchObject({ sessionNumber: 1 });
    });
  });
});
