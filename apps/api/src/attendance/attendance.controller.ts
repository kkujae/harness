import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { AttendanceStatus, Role } from '@prisma/client';
import { IsEnum } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AttendanceService } from './attendance.service';
import { CreateAttendanceDto } from './dto/create-attendance.dto';

/** PATCH body DTO (인라인 — 단순하므로 별도 파일 불필요) */
class UpdateAttendanceDto {
  @IsEnum(AttendanceStatus)
  status: AttendanceStatus;
}

/**
 * /attendance 엔드포인트
 *
 * 인증: 모든 라우트에 JwtAuthGuard 적용 (클래스 레벨)
 * 인가: 라우트별 RolesGuard + @Roles 데코레이터로 세분화
 */
@Controller('attendance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  /**
   * POST /attendance
   * 출결 등록 — INSTRUCTOR 전용
   */
  @Post()
  @Roles(Role.INSTRUCTOR)
  @HttpCode(HttpStatus.CREATED)
  checkIn(@Body() dto: CreateAttendanceDto) {
    return this.attendanceService.checkIn(dto);
  }

  /**
   * GET /attendance/cohort/:cohortId
   * 코호트 전체 출결 조회 — ADMIN, INSTRUCTOR
   */
  @Get('cohort/:cohortId')
  @Roles(Role.ADMIN, Role.INSTRUCTOR)
  getAttendanceByCohort(
    @Param('cohortId', new ParseUUIDPipe({ version: '4' })) cohortId: string,
  ) {
    return this.attendanceService.getAttendanceByCohort(cohortId);
  }

  /**
   * GET /attendance/student/:studentId
   * 학생 개인 출결 조회 — ADMIN, INSTRUCTOR 전체 허용 / STUDENT 본인만 허용
   *
   * [P2 수정] req.user.id → req.user.userId (jwt.strategy.validate 반환 키와 일치)
   */
  @Get('student/:studentId')
  @Roles(Role.ADMIN, Role.INSTRUCTOR, Role.STUDENT)
  async getAttendanceByStudent(
    @Param('studentId', new ParseUUIDPipe({ version: '4' })) studentId: string,
    @Request() req: { user: { userId: string; role: Role } },
  ) {
    // STUDENT 역할은 본인 데이터만 조회 가능
    if (req.user.role === Role.STUDENT && req.user.userId !== studentId) { // P2: id → userId
      throw new ForbiddenException('본인의 출결 정보만 조회할 수 있습니다.');
    }
    return this.attendanceService.getAttendanceByStudent(studentId);
  }

  /**
   * PATCH /attendance/:id
   * 출결 상태 변경 — INSTRUCTOR 전용
   */
  @Patch(':id')
  @Roles(Role.INSTRUCTOR)
  updateAttendance(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateAttendanceDto,
  ) {
    return this.attendanceService.updateAttendance(id, dto.status);
  }
}
