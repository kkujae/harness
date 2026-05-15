import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { StudentFilter, StudentService } from './student.service';

/**
 * /students 엔드포인트
 *
 * 인증: 모든 라우트에 JwtAuthGuard 적용 (클래스 레벨)
 * 인가: 라우트별 RolesGuard + @Roles 데코레이터로 세분화
 */
@Controller('students')
@UseGuards(JwtAuthGuard, RolesGuard)
export class StudentController {
  constructor(private readonly studentService: StudentService) {}

  /**
   * POST /students
   * 학생 등록 — Admin 전용
   */
  @Post()
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  createStudent(@Body() dto: CreateStudentDto) {
    return this.studentService.createStudent(dto);
  }

  /**
   * GET /students?name=홍길동&level=BEGINNER
   * 학생 목록 조회 — Admin, Instructor
   */
  @Get()
  @Roles(Role.ADMIN, Role.INSTRUCTOR)
  findAll(@Query() query: StudentFilter) {
    return this.studentService.findAll(query);
  }

  /**
   * GET /students/:id
   * 학생 상세 조회 (enrollments·attendance·payment 포함) — Admin, Instructor
   */
  @Get(':id')
  @Roles(Role.ADMIN, Role.INSTRUCTOR)
  findById(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.studentService.findById(id);
  }

  /**
   * PATCH /students/:id
   * 학생 정보 수정 — Admin 전용
   */
  @Patch(':id')
  @Roles(Role.ADMIN)
  updateStudent(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateStudentDto,
  ) {
    return this.studentService.updateStudent(id, dto);
  }
}
