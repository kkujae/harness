import { ContentType } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsUrl,
  Min,
} from 'class-validator';

export class CreateContentDto {
  @IsEnum(ContentType, {
    message: `type은 ${Object.values(ContentType).join(', ')} 중 하나여야 합니다.`,
  })
  type: ContentType;

  /**
   * 콘텐츠 URL.
   * VIDEO·PDF → 스토리지 경로 or CDN URL
   * LINK      → 외부 URL
   * QUIZ      → 퀴즈 API 내부 경로 (예: /api/quizzes/:id)
   */
  @IsUrl({ require_tld: false }, { message: '유효한 URL을 입력해주세요.' })
  url: string;

  /** 회차 내 노출 순서 (1-based, 중복 허용 — reorder로 최종 확정) */
  @IsInt({ message: 'sortOrder는 정수여야 합니다.' })
  @Min(1, { message: 'sortOrder는 1 이상이어야 합니다.' })
  sortOrder: number;
}
