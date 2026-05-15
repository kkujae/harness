import { PartialType } from '@nestjs/mapped-types';
import { CreateStudentDto } from './create-student.dto';
import { OmitType } from '@nestjs/mapped-types';

/**
 * 학생 수정 DTO.
 * CreateStudentDto에서 email·parentId를 제외한 필드를 모두 선택적(Optional)으로 상속.
 * - email: 가입 후 변경 불가 (별도 이메일 변경 플로우 필요)
 * - parentId: 학부모 연결은 별도 API로 처리
 */
export class UpdateStudentDto extends PartialType(
  OmitType(CreateStudentDto, ['email', 'parentId'] as const),
) {}
