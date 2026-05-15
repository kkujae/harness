import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
} from 'class-validator';
import { Level } from '@prisma/client';

export class CreateStudentDto {
  @IsString()
  @IsNotEmpty({ message: '이름은 필수입니다.' })
  name: string;

  @IsEmail({}, { message: '유효한 이메일 주소를 입력해주세요.' })
  email: string;

  @IsString()
  @Matches(/^[0-9]{2,3}-[0-9]{3,4}-[0-9]{4}$/, {
    message: '전화번호 형식이 올바르지 않습니다. (예: 010-1234-5678)',
  })
  phone: string;

  @IsEnum(Level, {
    message: `레벨은 ${Object.values(Level).join(', ')} 중 하나여야 합니다.`,
  })
  level: Level;

  /** 학부모 User ID (선택) */
  @IsUUID('4', { message: '학부모 ID는 UUID 형식이어야 합니다.' })
  @IsOptional()
  parentId?: string;
}
