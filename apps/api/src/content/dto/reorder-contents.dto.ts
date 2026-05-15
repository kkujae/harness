import { IsArray, IsUUID, ArrayNotEmpty } from 'class-validator';

export class ReorderContentsDto {
  /**
   * 정렬 후 순서대로 나열한 Content ID 배열.
   * 배열의 인덱스(0-based)가 새로운 sortOrder(1-based)가 된다.
   * 배열에 포함되지 않은 콘텐츠 ID가 있으면 BadRequest.
   */
  @IsArray({ message: 'orderedIds는 배열이어야 합니다.' })
  @ArrayNotEmpty({ message: '순서 변경할 콘텐츠 ID가 비어 있습니다.' })
  @IsUUID('4', { each: true, message: '각 항목은 UUID v4 형식이어야 합니다.' })
  orderedIds: string[];
}
