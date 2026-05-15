import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ContentService } from './content.service';
import { CreateContentDto } from './dto/create-content.dto';
import { ReorderContentsDto } from './dto/reorder-contents.dto';

/**
 * 콘텐츠 관련 엔드포인트
 *
 * 두 개의 루트 경로를 함께 처리하므로 @Controller() 에 prefix를 비워 둔다.
 *
 * 회차(Session) 하위 라우트:
 *   POST   /sessions/:sessionId/contents        — 콘텐츠 추가
 *   GET    /sessions/:sessionId/contents        — 콘텐츠 목록
 *   PATCH  /sessions/:sessionId/contents/reorder — 순서 변경
 *
 * 콘텐츠 직접 라우트:
 *   DELETE /contents/:id                        — 콘텐츠 삭제
 */
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class ContentController {
  constructor(private readonly contentService: ContentService) {}

  // ── POST /sessions/:sessionId/contents ───────────────────
  /**
   * 회차에 콘텐츠를 추가한다. (ADMIN, INSTRUCTOR)
   */
  @Post('sessions/:sessionId/contents')
  @Roles(Role.ADMIN, Role.INSTRUCTOR)
  @HttpCode(HttpStatus.CREATED)
  addContent(
    @Param('sessionId', new ParseUUIDPipe({ version: '4' })) sessionId: string,
    @Body() dto: CreateContentDto,
  ) {
    return this.contentService.addContent(sessionId, dto);
  }

  // ── GET /sessions/:sessionId/contents ────────────────────
  /**
   * 회차의 콘텐츠 목록을 sortOrder 순으로 반환한다.
   * 스펙에 역할 제한이 없으므로 인증만 요구 (RolesGuard는 @Roles 없으면 통과).
   */
  @Get('sessions/:sessionId/contents')
  getContentsBySession(
    @Param('sessionId', new ParseUUIDPipe({ version: '4' })) sessionId: string,
  ) {
    return this.contentService.getContentsBySession(sessionId);
  }

  // ── PATCH /sessions/:sessionId/contents/reorder ──────────
  /**
   * 회차 콘텐츠의 노출 순서를 일괄 변경한다. (ADMIN, INSTRUCTOR)
   * Body: { orderedIds: string[] }
   */
  @Patch('sessions/:sessionId/contents/reorder')
  @Roles(Role.ADMIN, Role.INSTRUCTOR)
  reorderContents(
    @Param('sessionId', new ParseUUIDPipe({ version: '4' })) sessionId: string,
    @Body() dto: ReorderContentsDto,
  ) {
    return this.contentService.reorderContents(sessionId, dto);
  }

  // ── DELETE /contents/:id ─────────────────────────────────
  /**
   * 콘텐츠를 삭제한다. (ADMIN 전용)
   */
  @Delete('contents/:id')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  deleteContent(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.contentService.deleteContent(id);
  }
}
