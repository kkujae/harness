import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { Level, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateStudentDto } from './dto/update-student.dto';

// ── 필터 타입 ────────────────────────────────────────────────
export interface StudentFilter {
  /** 이름 검색 (부분 일치, 대소문자 무시) */
  name?: string;
  /** 레벨 필터 */
  level?: Level;
}

// ── 공통 include 셋 ──────────────────────────────────────────
/** 목록 조회용: User + Student 프로필만 join */
const INCLUDE_PROFILE = {
  student: true,
} as const;

/** 상세 조회용: enrollments → cohort/attendance/payment 포함 */
const INCLUDE_DETAIL = {
  student: {
    include: {
      enrollments: {
        include: {
          cohort: {
            include: { course: true },
          },
          attendances: {
            include: { session: true },
            orderBy: { checkedAt: 'desc' as const },
          },
          payments: {
            include: { refunds: true },
            orderBy: { createdAt: 'desc' as const },
          },
        },
        orderBy: { enrolledAt: 'desc' as const },
      },
    },
  },
} as const;

// ── 서비스 ───────────────────────────────────────────────────
@Injectable()
export class StudentService {
  constructor(private readonly prisma: PrismaService) {}

  // ── 1. 학생 생성 ─────────────────────────────────────────
  /**
   * User(STUDENT) + Student 프로필을 단일 트랜잭션으로 생성.
   * - 임시 비밀번호를 bcrypt로 해싱 (실서비스: 이메일 발송 후 변경 유도)
   * - parentId가 제공된 경우 Parent 레코드 존재 여부 검증
   */
  async createStudent(dto: CreateStudentDto) {
    // 이메일 중복 확인
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException(
        `이미 사용 중인 이메일입니다: ${dto.email}`,
      );
    }

    // parentId가 제공된 경우 Parent 레코드 존재 확인
    if (dto.parentId) {
      const parent = await this.prisma.parent.findUnique({
        where: { userId: dto.parentId },
      });
      if (!parent) {
        throw new NotFoundException(
          `학부모(id: ${dto.parentId})를 찾을 수 없습니다.`,
        );
      }
    }

    // 임시 비밀번호 생성 및 해싱
    const tempPassword = Math.random().toString(36).slice(-8);
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    // User + Student 프로필을 트랜잭션으로 생성
    const user = await this.prisma.$transaction(async (tx) => {
      return tx.user.create({
        data: {
          email:        dto.email,
          passwordHash,
          role:         Role.STUDENT,
          name:         dto.name,
          phone:        dto.phone,
          student: {
            create: {
              level:    dto.level,
              ...(dto.parentId && { parentId: dto.parentId }),
            },
          },
        },
        include: INCLUDE_PROFILE,
      });
    });

    // 응답에서 passwordHash 제거
    const { passwordHash: _, ...safeUser } = user;
    return safeUser;
  }

  // ── 2. 학생 목록 조회 ────────────────────────────────────
  /**
   * STUDENT 역할 User + Student 프로필 목록.
   * name(부분 일치), level 필터 지원.
   */
  async findAll(filter?: StudentFilter) {
    const users = await this.prisma.user.findMany({
      where: {
        role: Role.STUDENT,
        ...(filter?.name && {
          name: { contains: filter.name, mode: 'insensitive' },
        }),
        ...(filter?.level && {
          student: { level: filter.level },
        }),
      },
      include: INCLUDE_PROFILE,
      orderBy: { name: 'asc' },
    });

    // passwordHash 제거
    return users.map(({ passwordHash: _, ...u }) => u);
  }

  // ── 3. 학생 상세 조회 ────────────────────────────────────
  /**
   * User + Student + enrollments(cohort·attendance·payment) 포함.
   * STUDENT 역할이 아니거나 존재하지 않으면 404.
   */
  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where:   { id },
      include: INCLUDE_DETAIL,
    });

    if (!user || user.role !== Role.STUDENT) {
      throw new NotFoundException(`학생(id: ${id})을 찾을 수 없습니다.`);
    }

    const { passwordHash: _, ...safeUser } = user;
    return safeUser;
  }

  // ── 4. 학생 정보 수정 ────────────────────────────────────
  /**
   * name, phone → User 테이블 / level → Student 테이블 업데이트.
   * 변경된 필드만 적용 (undefined 필드는 건너뜀).
   */
  async updateStudent(id: string, dto: UpdateStudentDto) {
    // 존재 + 역할 확인
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user || user.role !== Role.STUDENT) {
      throw new NotFoundException(`학생(id: ${id})을 찾을 수 없습니다.`);
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.name  !== undefined && { name:  dto.name }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.level !== undefined && {
          student: { update: { level: dto.level } },
        }),
      },
      include: INCLUDE_PROFILE,
    });

    const { passwordHash: _, ...safeUser } = updated;
    return safeUser;
  }
}
