import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateContentDto } from './dto/create-content.dto';
import { ReorderContentsDto } from './dto/reorder-contents.dto';

@Injectable()
export class ContentService {
  constructor(private readonly prisma: PrismaService) {}

  // ── 공통 헬퍼 ────────────────────────────────────────────

  /** Session 존재 여부 확인 — 없으면 404 */
  private async assertSessionExists(sessionId: string): Promise<void> {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
    });
    if (!session) {
      throw new NotFoundException(`회차(id: ${sessionId})를 찾을 수 없습니다.`);
    }
  }

  // ── 1. 콘텐츠 추가 ───────────────────────────────────────
  /**
   * 회차(Session)에 콘텐츠 1건을 추가한다.
   * - Session 존재 확인 후 Content 레코드 생성
   * - sortOrder 중복은 허용 (reorderContents로 최종 확정)
   */
  async addContent(sessionId: string, dto: CreateContentDto) {
    await this.assertSessionExists(sessionId);

    return this.prisma.content.create({
      data: {
        sessionId,
        type:      dto.type,
        url:       dto.url,
        sortOrder: dto.sortOrder,
      },
    });
  }

  // ── 2. 회차별 콘텐츠 목록 조회 ───────────────────────────
  /**
   * 특정 회차의 콘텐츠를 sortOrder 오름차순으로 반환한다.
   * - 인증 없이 조회 가능 (공개 엔드포인트, 컨트롤러에서 결정)
   */
  async getContentsBySession(sessionId: string) {
    await this.assertSessionExists(sessionId);

    return this.prisma.content.findMany({
      where:   { sessionId },
      orderBy: { sortOrder: 'asc' },
    });
  }

  // ── 3. 콘텐츠 순서 변경 ──────────────────────────────────
  /**
   * orderedIds 배열의 인덱스를 새로운 sortOrder(1-based)로 일괄 업데이트한다.
   *
   * 검증:
   * - orderedIds에 포함된 모든 ID가 해당 sessionId에 속해야 한다.
   * - orderedIds 수 == 해당 session의 실제 콘텐츠 수이어야 한다.
   *
   * 구현: Prisma $transaction 내 updateMany 대신
   *       각 update를 Promise.all로 묶어 단일 트랜잭션 처리
   */
  async reorderContents(sessionId: string, dto: ReorderContentsDto) {
    await this.assertSessionExists(sessionId);

    const { orderedIds } = dto;

    // 해당 session의 실제 콘텐츠 목록 조회
    const existing = await this.prisma.content.findMany({
      where:  { sessionId },
      select: { id: true },
    });
    const existingIds = new Set(existing.map((c) => c.id));

    // orderedIds 수 일치 검증
    if (orderedIds.length !== existingIds.size) {
      throw new BadRequestException(
        `orderedIds 항목 수(${orderedIds.length})가 회차 콘텐츠 수(${existingIds.size})와 다릅니다.`,
      );
    }

    // 모든 ID가 해당 session 소속인지 검증
    const unknown = orderedIds.filter((id) => !existingIds.has(id));
    if (unknown.length > 0) {
      throw new BadRequestException(
        `다음 콘텐츠 ID는 해당 회차에 속하지 않습니다: ${unknown.join(', ')}`,
      );
    }

    // 트랜잭션으로 sortOrder 일괄 업데이트
    await this.prisma.$transaction(
      orderedIds.map((id, index) =>
        this.prisma.content.update({
          where: { id },
          data:  { sortOrder: index + 1 },
        }),
      ),
    );

    // 갱신된 목록 반환
    return this.prisma.content.findMany({
      where:   { sessionId },
      orderBy: { sortOrder: 'asc' },
    });
  }

  // ── 4. 콘텐츠 삭제 ───────────────────────────────────────
  /**
   * Content 레코드를 삭제한다.
   * - 존재하지 않는 ID면 404
   */
  async deleteContent(contentId: string) {
    // 존재 확인
    const content = await this.prisma.content.findUnique({
      where: { id: contentId },
    });
    if (!content) {
      throw new NotFoundException(
        `콘텐츠(id: ${contentId})를 찾을 수 없습니다.`,
      );
    }

    await this.prisma.content.delete({ where: { id: contentId } });

    return { deleted: true, id: contentId };
  }
}
