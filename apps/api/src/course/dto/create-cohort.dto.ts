import { IsDateString, IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

export class CreateCohortDto {
  @IsInt()
  @Min(1)
  cohortNumber: number;

  @IsInt()
  @Min(1)
  capacity: number;

  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;

  @IsString()
  @IsNotEmpty()
  instructorId: string;
}
