import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * JWT 인증 가드 — AuthGuard('jwt') 의 명시적 별칭.
 * 컨트롤러에서 @UseGuards(JwtAuthGuard) 로 사용한다.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
