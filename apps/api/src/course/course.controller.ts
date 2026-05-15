import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CourseService, CourseFilter } from './course.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { CreateCohortDto } from './dto/create-cohort.dto';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '@prisma/client';

@Controller('courses')
export class CourseController {
  constructor(private readonly courseService: CourseService) {}

  /** POST /courses — 과정 생성 (ADMIN 전용) */
  @Post()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.ADMIN)
  createCourse(@Body() dto: CreateCourseDto) {
    return this.courseService.createCourse(dto);
  }

  /** GET /courses?level=&type=&brandCode= — 과정 목록 (인증 불필요) */
  @Get()
  findAll(@Query() query: CourseFilter) {
    return this.courseService.findAllCourses(query);
  }

  /** GET /courses/:id — 과정 상세 (cohorts 포함, 인증 불필요) */
  @Get(':id')
  findById(@Param('id') id: string) {
    return this.courseService.findCourseById(id);
  }

  /** POST /courses/:id/cohorts — 기수 생성 (ADMIN 전용) */
  @Post(':id/cohorts')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.ADMIN)
  createCohort(@Param('id') courseId: string, @Body() dto: CreateCohortDto) {
    return this.courseService.createCohort(courseId, dto);
  }

  /** GET /courses/:id/cohorts — 기수 목록 (인증 필요) */
  @Get(':id/cohorts')
  @UseGuards(AuthGuard('jwt'))
  findCohorts(@Param('id') courseId: string) {
    return this.courseService.findCohortsByCourse(courseId);
  }
}
