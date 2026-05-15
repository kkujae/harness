import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AttendanceModule } from './attendance/attendance.module';
import { AuthModule } from './auth/auth.module';
import { ContentModule } from './content/content.module';
import { CourseModule } from './course/course.module';
import { PaymentModule } from './payment/payment.module';
import { PrismaModule } from './prisma/prisma.module';
import { StudentModule } from './student/student.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    CourseModule,
    StudentModule,
    PaymentModule,
    ContentModule,
    AttendanceModule,
  ],
  controllers: [AppController],
  providers:   [AppService],
})
export class AppModule {}
