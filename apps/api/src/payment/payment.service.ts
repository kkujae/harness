import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EnrollmentStatus, PaymentMethod, PaymentStatus, RefundStatus } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { MockPgService } from './mock-pg.service';

@Injectable()
export class PaymentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mockPg: MockPgService,
  ) {}

  /**
   * 결제 생성 + 등록 활성화
   * 흐름: mockPg.prepare → Payment 생성(PENDING) → mockPg.verify → $transaction(Payment PAID + Enrollment ACTIVE)
   *
   * [P1-4 수정]
   * - mockPg.verify()를 try-catch로 감싸 PG 예외를 BadRequestException으로 변환
   * - verify 실패 시 $transaction으로 Payment.status=FAILED 저장 (Enrollment는 PENDING 유지)
   * - verify 성공 시 Payment PAID + Enrollment ACTIVE를 단일 $transaction으로 처리
   */
  async createPayment(
    studentId: string,
    cohortId: string,
    amount: number,
    method: PaymentMethod,
  ) {
    // 1. 기수 존재 확인
    const cohort = await this.prisma.cohort.findUnique({ where: { id: cohortId } });
    if (!cohort) {
      throw new NotFoundException(`기수(id: ${cohortId})를 찾을 수 없습니다.`);
    }

    // 2. Enrollment 조회 또는 생성 (PENDING)
    let enrollment = await this.prisma.enrollment.findUnique({
      where: { studentId_cohortId: { studentId, cohortId } },
    });

    if (!enrollment) {
      enrollment = await this.prisma.enrollment.create({
        data: {
          studentId,
          cohortId,
          status: EnrollmentStatus.PENDING,
          enrolledAt: new Date(),
        },
      });
    }

    // 3. Mock PG 결제 준비
    const merchantUid = randomUUID();
    const pgPrepare = this.mockPg.prepare(merchantUid, amount);

    // 4. Payment 레코드 생성 (PENDING)
    const payment = await this.prisma.payment.create({
      data: {
        enrollmentId: enrollment.id,
        amount,
        method,
        status: PaymentStatus.PENDING,
        pgTransactionId: pgPrepare.pgTransactionId,
        merchantUid,
      },
    });

    // 5. Mock PG 결제 검증 — PG 예외를 try-catch로 포획
    let pgVerify: { status: string };
    try {
      pgVerify = this.mockPg.verify(pgPrepare.pgTransactionId);
    } catch (err) {
      // verify 실패: Payment FAILED 저장 (Enrollment는 PENDING 유지)
      await this.prisma.$transaction([
        this.prisma.payment.update({
          where: { id: payment.id },
          data: { status: PaymentStatus.FAILED },
        }),
      ]);
      throw new BadRequestException(
        err instanceof Error ? err.message : '결제 검증에 실패했습니다.',
      );
    }

    if (pgVerify.status !== 'PAID') {
      // verify가 throw 없이 비-PAID를 반환한 경우 (방어 코드)
      await this.prisma.$transaction([
        this.prisma.payment.update({
          where: { id: payment.id },
          data: { status: PaymentStatus.FAILED },
        }),
      ]);
      throw new BadRequestException('결제 검증에 실패했습니다.');
    }

    // 6. Payment PAID + Enrollment ACTIVE — 단일 $transaction
    const [updatedPayment] = await this.prisma.$transaction([
      this.prisma.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.PAID },
      }),
      this.prisma.enrollment.update({
        where: { id: enrollment.id },
        data: { status: EnrollmentStatus.ACTIVE },
      }),
    ]);

    return updatedPayment;
  }

  /**
   * 학생 본인의 결제 내역 조회
   */
  async getPaymentsByStudent(studentId: string) {
    return this.prisma.payment.findMany({
      where: {
        enrollment: { studentId },
      },
      include: {
        enrollment: {
          include: {
            cohort: { include: { course: true } },
          },
        },
        refunds: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * 전체 결제 내역 조회 (ADMIN 전용)
   */
  async getAllPayments() {
    return this.prisma.payment.findMany({
      include: {
        enrollment: {
          include: {
            student: { include: { user: true } },
            cohort: { include: { course: true } },
          },
        },
        refunds: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * 환불 요청
   * Payment가 PAID 상태일 때만 가능. mockPg.refund 호출 후 Refund 레코드 생성.
   *
   * [P1-5 수정]
   * - mockPg.refund()를 try-catch로 감싸 PG 예외를 BadRequestException으로 변환
   *   (미처리 시 InternalServerError 500 노출)
   */
  async requestRefund(paymentId: string, reason: string, requestingStudentId?: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { enrollment: true },
    });

    if (!payment) {
      throw new NotFoundException(`결제(id: ${paymentId})를 찾을 수 없습니다.`);
    }

    // 학생 본인 결제인지 확인 (ADMIN이 호출할 경우 requestingStudentId 미전달)
    if (requestingStudentId && payment.enrollment.studentId !== requestingStudentId) {
      throw new BadRequestException('본인의 결제만 환불 요청할 수 있습니다.');
    }

    if (payment.status !== PaymentStatus.PAID) {
      throw new BadRequestException('PAID 상태의 결제만 환불 요청할 수 있습니다.');
    }

    if (!payment.pgTransactionId) {
      throw new BadRequestException('PG 트랜잭션 ID가 없어 환불 처리가 불가합니다.');
    }

    // Mock PG 환불 — PG 예외를 try-catch로 포획하여 500 노출 방지
    try {
      this.mockPg.refund(payment.pgTransactionId, payment.amount);
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : '환불 처리 중 오류가 발생했습니다.',
      );
    }

    // Refund 레코드 생성 + Payment CANCELLED + Enrollment REFUNDED 트랜잭션
    const [refund] = await this.prisma.$transaction([
      this.prisma.refund.create({
        data: {
          paymentId: payment.id,
          amount: payment.amount,
          reason,
          status: RefundStatus.PROCESSED,
        },
      }),
      this.prisma.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.CANCELLED },
      }),
      this.prisma.enrollment.update({
        where: { id: payment.enrollmentId },
        data: { status: EnrollmentStatus.REFUNDED },
      }),
    ]);

    return refund;
  }
}
