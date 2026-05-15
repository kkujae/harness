import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Level, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { StudentService } from './student.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStudentDto } from './dto/create-student.dto';

// bcrypt 전체 모듈 mock (auth.service.spec.ts 동일 패턴)
jest.mock('bcryptjs');

describe('StudentService', () => {
  let service: StudentService;

  // ── PrismaService mock ───────────────────────────────────
  // $transaction은 콜백형으로 호출 (createStudent 내부 패턴):
  //   prisma.$transaction(async tx => tx.user.create(...))
  // → mockImplementation으로 tx(= mockTx)를 주입
  const mockTx = {
    user: { create: jest.fn() },
  };

  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
      findMany:   jest.fn(),
    },
    parent: {
      findUnique: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<StudentService>(StudentService);

    // 각 테스트 전 mock 초기화
    jest.clearAllMocks();

    // 기본: $transaction은 콜백을 받아 mockTx로 실행
    mockPrisma.$transaction.mockImplementation(
      (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx),
    );
  });

  // ──────────────────────────────────────────────────────────
  // createStudent
  // ──────────────────────────────────────────────────────────

  describe('createStudent', () => {
    const dto: CreateStudentDto = {
      name:  '홍길동',
      email: 'hong@test.com',
      phone: '010-1234-5678',
      level: Level.BEGINNER,
    };

    // $transaction 안의 tx.user.create가 반환할 값 (passwordHash 포함)
    const createdUserRaw = {
      id:           'user-id-1',
      email:        dto.email,
      passwordHash: 'hashed-pw',
      role:         Role.STUDENT,
      name:         dto.name,
      phone:        dto.phone,
      student:      { userId: 'user-id-1', level: Level.BEGINNER, parentId: null },
    };

    it('학생 등록 성공 - User(STUDENT) + Student 프로필 생성', async () => {
      // Arrange
      mockPrisma.user.findUnique.mockResolvedValue(null);       // 중복 없음
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-pw');
      mockTx.user.create.mockResolvedValue(createdUserRaw);

      // Act
      const result = await service.createStudent(dto);

      // Assert — 중복 확인 호출
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: dto.email },
      });

      // Assert — $transaction 실행 (콜백형)
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);

      // Assert — tx.user.create 호출 형태
      expect(mockTx.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: dto.email,
            role:  Role.STUDENT,
            name:  dto.name,
            phone: dto.phone,
            student: { create: expect.objectContaining({ level: Level.BEGINNER }) },
          }),
        }),
      );

      // Assert — passwordHash가 응답에서 제거됨
      expect(result).not.toHaveProperty('passwordHash');
      expect(result).toMatchObject({
        id:    'user-id-1',
        email: dto.email,
        role:  Role.STUDENT,
        name:  dto.name,
      });
    });

    it('학생 등록 실패 - 중복 이메일 시 ConflictException', async () => {
      // Arrange
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'existing', email: dto.email });

      // Act & Assert
      await expect(service.createStudent(dto)).rejects.toThrow(ConflictException);
      await expect(service.createStudent(dto)).rejects.toThrow(dto.email);

      // $transaction 및 tx.user.create 미호출
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(mockTx.user.create).not.toHaveBeenCalled();
    });

    it('학생 등록 실패 - 존재하지 않는 parentId 시 NotFoundException', async () => {
      // Arrange
      const dtoWithParent: CreateStudentDto = { ...dto, parentId: 'non-existent-parent' };
      mockPrisma.user.findUnique.mockResolvedValue(null);
      mockPrisma.parent.findUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.createStudent(dtoWithParent)).rejects.toThrow(NotFoundException);
      expect(mockPrisma.parent.findUnique).toHaveBeenCalledWith({
        where: { userId: 'non-existent-parent' },
      });
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────────────────
  // findAll
  // ──────────────────────────────────────────────────────────

  describe('findAll', () => {
    it('학생 목록 조회 - 필터 없음', async () => {
      // Arrange
      const rawUsers = [
        { id: 'u1', email: 'a@test.com', passwordHash: 'h1', role: Role.STUDENT, name: '가나', phone: '010-0000-0001', student: { level: Level.BEGINNER } },
        { id: 'u2', email: 'b@test.com', passwordHash: 'h2', role: Role.STUDENT, name: '나다', phone: '010-0000-0002', student: { level: Level.INTERMEDIATE } },
      ];
      mockPrisma.user.findMany.mockResolvedValue(rawUsers);

      // Act
      const result = await service.findAll();

      // Assert
      expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where:    { role: Role.STUDENT },
          orderBy:  { name: 'asc' },
        }),
      );
      expect(result).toHaveLength(2);
      // passwordHash 제거 확인
      result.forEach((u) => expect(u).not.toHaveProperty('passwordHash'));
    });

    it('학생 목록 조회 - 이름 필터 적용', async () => {
      // Arrange
      mockPrisma.user.findMany.mockResolvedValue([]);

      // Act
      await service.findAll({ name: '홍' });

      // Assert — where에 name 조건 포함
      expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            name: { contains: '홍', mode: 'insensitive' },
          }),
        }),
      );
    });

    it('학생 목록 조회 - 레벨 필터 적용', async () => {
      // Arrange
      mockPrisma.user.findMany.mockResolvedValue([]);

      // Act
      await service.findAll({ level: Level.ADVANCED });

      // Assert — where에 student.level 조건 포함
      expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            student: { level: Level.ADVANCED },
          }),
        }),
      );
    });
  });

  // ──────────────────────────────────────────────────────────
  // findById
  // ──────────────────────────────────────────────────────────

  describe('findById', () => {
    const studentId = 'user-id-1';

    const rawUser = {
      id:           studentId,
      email:        'hong@test.com',
      passwordHash: 'hashed-pw',
      role:         Role.STUDENT,
      name:         '홍길동',
      phone:        '010-1234-5678',
      student: {
        userId:  studentId,
        level:   Level.BEGINNER,
        enrollments: [
          {
            id:        'enroll-1',
            cohortId:  'cohort-1',
            status:    'ACTIVE',
            cohort:    { id: 'cohort-1', course: { title: '파이썬 기초' } },
            attendances: [],
            payments:    [],
          },
        ],
      },
    };

    it('학생 상세 조회 - enrollments 포함', async () => {
      // Arrange
      mockPrisma.user.findUnique.mockResolvedValue(rawUser);

      // Act
      const result = await service.findById(studentId);

      // Assert — findUnique 호출 확인 (INCLUDE_DETAIL 포함)
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: studentId } }),
      );

      // Assert — passwordHash 제거
      expect(result).not.toHaveProperty('passwordHash');

      // Assert — enrollments 포함
      expect(result.student).toBeDefined();
      expect(result.student.enrollments).toHaveLength(1);
      expect(result.student.enrollments[0].cohort.course.title).toBe('파이썬 기초');
    });

    it('학생 상세 조회 실패 - 없는 ID 시 NotFoundException', async () => {
      // Arrange
      mockPrisma.user.findUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.findById('no-such-id')).rejects.toThrow(NotFoundException);
      await expect(service.findById('no-such-id')).rejects.toThrow(/no-such-id/);
    });

    it('학생 상세 조회 실패 - STUDENT 역할이 아닌 경우 NotFoundException', async () => {
      // Arrange — ADMIN 역할 user 반환
      mockPrisma.user.findUnique.mockResolvedValue({ ...rawUser, role: Role.ADMIN });

      // Act & Assert
      await expect(service.findById(studentId)).rejects.toThrow(NotFoundException);
    });
  });

  // ──────────────────────────────────────────────────────────
  // updateStudent
  // ──────────────────────────────────────────────────────────

  describe('updateStudent', () => {
    const studentId = 'user-id-1';
    const existingUser = {
      id: studentId, role: Role.STUDENT, name: '홍길동', phone: '010-1234-5678',
      passwordHash: 'h', email: 'hong@test.com',
    };

    it('학생 정보 수정 성공 - name, phone 변경', async () => {
      // Arrange
      const updatedRaw = { ...existingUser, name: '김철수', phone: '010-9999-0000', student: { level: Level.BEGINNER } };
      mockPrisma.user.findUnique.mockResolvedValue(existingUser);
      // update mock은 mockPrisma.user.update 필요 — mockPrisma에 추가
      (mockPrisma.user as any).update = jest.fn().mockResolvedValue(updatedRaw);

      // Act
      const result = await service.updateStudent(studentId, { name: '김철수', phone: '010-9999-0000' });

      // Assert
      expect(result).not.toHaveProperty('passwordHash');
      expect(result.name).toBe('김철수');
    });

    it('학생 수정 실패 - 없는 ID 시 NotFoundException', async () => {
      // Arrange
      mockPrisma.user.findUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.updateStudent('ghost', {})).rejects.toThrow(NotFoundException);
    });
  });
});
