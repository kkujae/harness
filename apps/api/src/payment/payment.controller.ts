import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentService } from './payment.service';

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  /**
   * POST /payments — 결제 생성 (STUDENT)
   * [P2 수정] req.user.sub → req.user.userId (jwt.strategy.validate 반환 키와 일치)
   */
  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.STUDENT)
  createPayment(@Request() req: any, @Body() dto: CreatePaymentDto) {
    const studentId: string = req.user.userId; // P2: sub → userId
    return this.paymentService.createPayment(
      studentId,
      dto.cohortId,
      dto.amount,
      dto.method,
    );
  }

  /**
   * GET /payments/my — 내 결제 내역 조회 (STUDENT)
   * NOTE: ':id' 보다 먼저 선언해야 라우트 충돌이 없음.
   * [P2 수정] req.user.sub → req.user.userId
   */
  @Get('my')
  @UseGuards(RolesGuard)
  @Roles(Role.STUDENT)
  getMyPayments(@Request() req: any) {
    const studentId: string = req.user.userId; // P2: sub → userId
    return this.paymentService.getPaymentsByStudent(studentId);
  }

  /**
   * GET /payments — 전체 결제 내역 조회 (ADMIN)
   */
  @Get()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  getAllPayments() {
    return this.paymentService.getAllPayments();
  }

  /**
   * POST /payments/:id/refund — 환불 요청 (STUDENT)
   * [P2 수정] req.user.sub → req.user.userId
   */
  @Post(':id/refund')
  @UseGuards(RolesGuard)
  @Roles(Role.STUDENT)
  requestRefund(
    @Param('id') paymentId: string,
    @Request() req: any,
    @Body('reason') reason: string,
  ) {
    const studentId: string = req.user.userId; // P2: sub → userId
    return this.paymentService.requestRefund(paymentId, reason, studentId);
  }
}
