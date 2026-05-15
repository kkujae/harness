import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { CreateCohortDto } from './dto/create-cohort.dto';
import { CohortStatus, Level, CourseType } from '@prisma/client';

export interface CourseFilter {
  level?: Level;
  type?: CourseType;
  brandCode?: string;
}

@Injectable()
export class CourseService {
  constructor(private readonly prisma: PrismaService) {}

  async createCourse(dto: CreateCourseDto) {
    return this.prisma.course.create({
      data: {
        title: dto.title,
        level: dto.level,
        type: dto.type,
        description: dto.description,
        brandCode: dto.brandCode,
      },
    });
  }

  async findAllCourses(filter?: CourseFilter) {
    return this.prisma.course.findMany({
      where: {
        ...(filter?.level && { level: filter.level }),
        ...(filter?.type && { type: filter.type }),
        ...(filter?.brandCode && { brandCode: filter.brandCode }),
      },
      orderBy: { title: 'asc' },
    });
  }

  async findCourseById(id: string) {
    const course = await this.prisma.course.findUnique({
      where: { id },
      include: {
        cohorts: {
          include: {
            instructor: { include: { user: true } },
          },
          orderBy: { cohortNumber: 'asc' },
        },
      },
    });

    if (!course) {
      throw new NotFoundException(`과정(id: ${id})을 찾을 수 없습니다.`);
    }

    return course;
  }

  async createCohort(courseId: string, dto: CreateCohortDto) {
    // 과정 존재 확인
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      throw new NotFoundException(`과정(id: ${courseId})을 찾을 수 없습니다.`);
    }

    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);

    // 수업일(월~금)을 계산하여 Session 자동 생성
    const sessionDates = this.generateSessionDates(startDate, endDate);

    const cohort = await this.prisma.cohort.create({
      data: {
        courseId,
        instructorId: dto.instructorId,
        cohortNumber: dto.cohortNumber,
        capacity: dto.capacity,
        startDate,
        endDate,
        status: CohortStatus.RECRUITING,
        sessions: {
          create: sessionDates.map((date, index) => ({
            sessionNumber: index + 1,
            title: `${course.title} ${dto.cohortNumber}기 ${index + 1}회차`,
            date,
          })),
        },
      },
      include: {
        sessions: { orderBy: { sessionNumber: 'asc' } },
        instructor: { include: { user: true } },
      },
    });

    return cohort;
  }

  async findCohortsByCourse(courseId: string) {
    // 과정 존재 확인
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      throw new NotFoundException(`과정(id: ${courseId})을 찾을 수 없습니다.`);
    }

    return this.prisma.cohort.findMany({
      where: { courseId },
      include: {
        instructor: { include: { user: true } },
        _count: { select: { sessions: true, enrollments: true } },
      },
      orderBy: { cohortNumber: 'asc' },
    });
  }

  /**
   * startDate ~ endDate 사이의 평일(월~금) 날짜 목록 반환
   */
  private generateSessionDates(startDate: Date, endDate: Date): Date[] {
    const dates: Date[] = [];
    const current = new Date(startDate);

    while (current <= endDate) {
      const dayOfWeek = current.getDay(); // 0=일, 6=토
      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        dates.push(new Date(current));
      }
      current.setDate(current.getDate() + 1);
    }

    return dates;
  }
}
