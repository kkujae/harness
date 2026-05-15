import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { StudentController } from './student.controller';
import { StudentService } from './student.service';

@Module({
  imports:     [PrismaModule],
  controllers: [StudentController],
  providers:   [StudentService],
  exports:     [StudentService],   // 다른 모듈(출결, 수강권 등)에서 재사용 가능
})
export class StudentModule {}
