import {
  Injectable,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
  InternalServerErrorException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';

export interface RegisterDto {
  email: string;
  password: string;
  name: string;
  phone: string;
  role: Role;
}

export interface LoginDto {
  email: string;
  password: string;
}

/** 허용된 공개 가입 역할 */
const ALLOWED_REGISTER_ROLES: Role[] = [Role.STUDENT, Role.PARENT];

@Injectable()
export class AuthService {
  private readonly jwtSecret: string;
  private readonly jwtRefreshSecret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {
    // P1-3: 환경변수 없으면 서버 시작 시 즉시 실패
    if (!process.env.JWT_SECRET) {
      throw new InternalServerErrorException(
        'JWT_SECRET 환경변수가 설정되지 않았습니다.',
      );
    }
    this.jwtSecret = process.env.JWT_SECRET;

    // P1-1: JWT_REFRESH_SECRET 없으면 JWT_SECRET + '-refresh' 접미사 사용
    this.jwtRefreshSecret =
      process.env.JWT_REFRESH_SECRET ?? `${this.jwtSecret}-refresh`;
  }

  async register(dto: RegisterDto) {
    // P1-2: STUDENT, PARENT만 공개 가입 허용
    if (!ALLOWED_REGISTER_ROLES.includes(dto.role)) {
      throw new ForbiddenException('관리자 계정은 직접 생성할 수 없습니다');
    }

    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('이미 사용 중인 이메일입니다.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        name: dto.name,
        phone: dto.phone,
        role: dto.role,
        // 역할별 프로필 자동 생성 (Prisma nested create — 단일 트랜잭션)
        ...(dto.role === Role.STUDENT && {
          student: { create: { level: 'BEGINNER' } },
        }),
        ...(dto.role === Role.PARENT && {
          parent: { create: {} },
        }),
      },
    });

    const tokens = this.issueTokens(user.id, user.email, user.role);
    return {
      ...tokens,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) {
      throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다.');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다.');
    }

    const tokens = this.issueTokens(user.id, user.email, user.role);
    return {
      ...tokens,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    };
  }

  async refreshToken(token: string) {
    try {
      // P1-1: refreshToken 검증은 jwtRefreshSecret으로
      const payload = this.jwtService.verify(token, {
        secret: this.jwtRefreshSecret,
      });

      // P1-3: accessToken 서명도 하드코딩 fallback 없이 jwtSecret 사용
      const accessToken = this.jwtService.sign(
        { sub: payload.sub, email: payload.email, role: payload.role },
        { secret: this.jwtSecret, expiresIn: '15m' },
      );

      return { accessToken };
    } catch {
      throw new UnauthorizedException('유효하지 않거나 만료된 리프레시 토큰입니다.');
    }
  }

  private issueTokens(userId: string, email: string, role: Role) {
    const payload = { sub: userId, email, role };

    // P1-1: accessToken은 JWT_SECRET, refreshToken은 JWT_REFRESH_SECRET
    const accessToken = this.jwtService.sign(payload, {
      secret: this.jwtSecret,
      expiresIn: '15m',
    });
    const refreshToken = this.jwtService.sign(payload, {
      secret: this.jwtRefreshSecret,
      expiresIn: '7d',
    });

    return { accessToken, refreshToken };
  }
}
