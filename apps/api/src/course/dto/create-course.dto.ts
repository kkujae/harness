import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Level, CourseType } from '@prisma/client';

export class CreateCourseDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsEnum(Level)
  level: Level;

  @IsEnum(CourseType)
  type: CourseType;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsString()
  @IsOptional()
  brandCode?: string;
}
