import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { MockPgService } from './mock-pg.service';
import { PaymentController } from './payment.controller';
import { PaymentService } from './payment.service';

@Module({
  imports: [PrismaModule],
  controllers: [PaymentController],
  providers: [PaymentService, MockPgService],
  exports: [PaymentService],
})
export class PaymentModule {}
