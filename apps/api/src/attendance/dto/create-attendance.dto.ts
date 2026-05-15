import { AttendanceStatus } from '@prisma/client';
import { IsEnum, IsUUID } from 'class-validator';

export class CreateAttendanceDto {
  @IsUUID('4')
  enrollmentId: string;

  @IsUUID('4')
  sessionId: string;

  @IsEnum(AttendanceStatus)
  status: AttendanceStatus;
}
