import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthService, RegisterDto } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

// bcrypt 전체 모듈 mock
jest.mock('bcryptjs');

describe('AuthService', () => {
  let service: AuthService;

  // PrismaService mock 객체
  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };

  // JwtService mock 객체
  const mockJwtService = {
    sign: jest.fn().mockReturnValue('mock-token'),
    verify: jest.fn(),
  };

  beforeAll(() => {
    // JWT_SECRET 환경변수 설정 (AuthService 생성자에서 요구)
    process.env.JWT_SECRET = 'test-secret';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);

    // 각 테스트 전 mock 초기화
    jest.clearAllMocks();
    mockJwtService.sign.mockReturnValue('mock-token');
  });

  // ──────────────────────────────────────────
  // 회원가입
  // ──────────────────────────────────────────

  describe('register', () => {
    const studentDto: RegisterDto = {
      email: 'student@test.com',
      password: 'password123',
      name: '홍길동',
      phone: '010-1234-5678',
      role: Role.STUDENT,
    };

    it('회원가입 성공 - STUDENT 역할', async () => {
      // Arrange
      mockPrisma.user.findUnique.mockResolvedValue(null); // 중복 없음
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-password');
      mockPrisma.user.create.mockResolvedValue({
        id: 'user-id-1',
        email: studentDto.email,
        role: Role.STUDENT,
      });

      // Act
      const result = await service.register(studentDto);

      // Assert
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: studentDto.email },
      });
      expect(bcrypt.hash).toHaveBeenCalledWith(studentDto.password, 10);
      expect(mockPrisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: studentDto.email,
            passwordHash: 'hashed-password',
            role: Role.STUDENT,
          }),
        }),
      );
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('회원가입 실패 - 중복 이메일 시 ConflictException', async () => {
      // Arrange
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'existing-user',
        email: studentDto.email,
      });

      // Act & Assert
      await expect(service.register(studentDto)).rejects.toThrow(ConflictException);
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });

    it('회원가입 차단 - ADMIN 역할 시 ForbiddenException', async () => {
      // Arrange
      const adminDto: RegisterDto = { ...studentDto, role: Role.ADMIN };

      // Act & Assert
      await expect(service.register(adminDto)).rejects.toThrow(ForbiddenException);
      // 역할 검증은 DB 조회 전에 이루어져야 함
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────
  // 로그인
  // ──────────────────────────────────────────

  describe('login', () => {
    const loginDto = {
      email: 'student@test.com',
      password: 'password123',
    };

    const existingUser = {
      id: 'user-id-1',
      email: loginDto.email,
      passwordHash: 'hashed-password',
      role: Role.STUDENT,
    };

    it('로그인 성공 - 올바른 이메일/비밀번호', async () => {
      // Arrange
      mockPrisma.user.findUnique.mockResolvedValue(existingUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      // Act
      const result = await service.login(loginDto);

      // Assert
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: loginDto.email },
      });
      expect(bcrypt.compare).toHaveBeenCalledWith(loginDto.password, existingUser.passwordHash);
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('로그인 실패 - 잘못된 비밀번호 시 UnauthorizedException', async () => {
      // Arrange
      mockPrisma.user.findUnique.mockResolvedValue(existingUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false); // 비밀번호 불일치

      // Act & Assert
      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
    });

    it('로그인 실패 - 존재하지 않는 이메일 시 UnauthorizedException', async () => {
      // Arrange
      mockPrisma.user.findUnique.mockResolvedValue(null); // 사용자 없음

      // Act & Assert
      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
      // 사용자가 없으면 bcrypt.compare를 호출하지 않아야 함
      expect(bcrypt.compare).not.toHaveBeenCalled();
    });
  });
});
