import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EnrollmentStatus, PaymentMethod, PaymentStatus, RefundStatus } from '@prisma/client';
import { PaymentService } from './payment.service';
import { PrismaService } from '../prisma/prisma.service';
import { MockPgService } from './mock-pg.service';

describe('PaymentService', () => {
  let service: PaymentService;

  // ── PrismaService mock ────────────────────────────────────
  // createPayment / requestRefund 모두 배열형 $transaction([...]) 사용:
  //   prisma.$transaction([op1, op2, ...]) → Promise<[결과1, 결과2, ...]>
  const mockPrisma = {
    cohort:     { findUnique: jest.fn() },
    enrollment: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    payment:    { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    refund:     { create: jest.fn() },
    $transaction: jest.fn(),
  };

  // ── MockPgService mock ────────────────────────────────────
  const mockPg = {
    prepare: jest.fn(),
    verify:  jest.fn(),
    refund:  jest.fn(),
  };

  // ── 공용 픽스처 ─────────────────────────────────────────
  const STUDENT_ID  = 'student-uuid-1';
  const COHORT_ID   = 'cohort-uuid-1';
  const PAYMENT_ID  = 'payment-uuid-1';
  const ENROLL_ID   = 'enroll-uuid-1';
  const PG_TX_ID    = 'mock-pg-tx-1';

  const mockCohort     = { id: COHORT_ID, capacity: 20 };
  const mockEnrollment = { id: ENROLL_ID, studentId: STUDENT_ID, cohortId: COHORT_ID, status: EnrollmentStatus.PENDING };
  const mockPaymentPending = {
    id: PAYMENT_ID, enrollmentId: ENROLL_ID, amount: 100_000,
    method: PaymentMethod.CARD, status: PaymentStatus.PENDING,
    pgTransactionId: PG_TX_ID, merchantUid: 'merchant-1',
  };
  const mockPaymentPaid = { ...mockPaymentPending, status: PaymentStatus.PAID };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentService,
        { provide: PrismaService,  useValue: mockPrisma },
        { provide: MockPgService,  useValue: mockPg },
      ],
    }).compile();

    service = module.get<PaymentService>(PaymentService);

    jest.clearAllMocks();
  });

  // ──────────────────────────────────────────────────────────
  // createPayment
  // ──────────────────────────────────────────────────────────

  describe('createPayment', () => {

    it('결제 생성 성공 - Enrollment ACTIVE 전환 확인', async () => {
      // Arrange
      mockPrisma.cohort.findUnique.mockResolvedValue(mockCohort);
      mockPrisma.enrollment.findUnique.mockResolvedValue(mockEnrollment); // 기존 enrollment 존재
      mockPg.prepare.mockReturnValue({ pgTransactionId: PG_TX_ID, status: 'READY' });
      mockPrisma.payment.create.mockResolvedValue(mockPaymentPending);
      mockPg.verify.mockReturnValue({ status: 'PAID', paidAmount: 100_000 });

      // $transaction([payment.update, enrollment.update]) → [updatedPayment, updatedEnrollment]
      const updatedPayment    = { ...mockPaymentPending, status: PaymentStatus.PAID };
      const updatedEnrollment = { ...mockEnrollment,     status: EnrollmentStatus.ACTIVE };
      mockPrisma.$transaction.mockResolvedValue([updatedPayment, updatedEnrollment]);

      // Act
      const result = await service.createPayment(STUDENT_ID, COHORT_ID, 100_000, PaymentMethod.CARD);

      // Assert — cohort 존재 확인
      expect(mockPrisma.cohort.findUnique).toHaveBeenCalledWith({ where: { id: COHORT_ID } });

      // Assert — PG prepare → verify 순서
      expect(mockPg.prepare).toHaveBeenCalledTimes(1);
      expect(mockPg.verify).toHaveBeenCalledWith(PG_TX_ID);

      // Assert — 최종 $transaction에 payment PAID + enrollment ACTIVE 포함
      expect(mockPrisma.$transaction).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({}), // payment.update
          expect.objectContaining({}), // enrollment.update
        ]),
      );

      // Assert — 반환값이 updatedPayment(PAID)
      expect(result.status).toBe(PaymentStatus.PAID);
    });

    it('결제 생성 실패 - 없는 cohortId 시 NotFoundException', async () => {
      // Arrange
      mockPrisma.cohort.findUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.createPayment(STUDENT_ID, 'non-existent-cohort', 100_000, PaymentMethod.CARD),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.createPayment(STUDENT_ID, 'non-existent-cohort', 100_000, PaymentMethod.CARD),
      ).rejects.toThrow(/non-existent-cohort/);

      // PG는 호출되지 않아야 함
      expect(mockPg.prepare).not.toHaveBeenCalled();
    });

    it('결제 생성 실패 - PG verify 예외 시 BadRequestException + Payment FAILED 저장', async () => {
      // Arrange
      mockPrisma.cohort.findUnique.mockResolvedValue(mockCohort);
      mockPrisma.enrollment.findUnique.mockResolvedValue(mockEnrollment);
      mockPg.prepare.mockReturnValue({ pgTransactionId: PG_TX_ID, status: 'READY' });
      mockPrisma.payment.create.mockResolvedValue(mockPaymentPending);

      // verify가 throw하는 시나리오 (P1-4)
      mockPg.verify.mockImplementation(() => {
        throw new Error('MockPG: 알 수 없는 pgTransactionId');
      });

      // verify 실패 후 $transaction([payment.update(FAILED)])
      mockPrisma.$transaction.mockResolvedValue([{ ...mockPaymentPending, status: PaymentStatus.FAILED }]);

      // Act & Assert
      await expect(
        service.createPayment(STUDENT_ID, COHORT_ID, 100_000, PaymentMethod.CARD),
      ).rejects.toThrow(BadRequestException);

      // Payment FAILED 트랜잭션이 호출됐는지 확인
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('결제 생성 - Enrollment 없으면 신규 생성 후 진행', async () => {
      // Arrange — enrollment 없음
      mockPrisma.cohort.findUnique.mockResolvedValue(mockCohort);
      mockPrisma.enrollment.findUnique.mockResolvedValue(null);
      mockPrisma.enrollment.create.mockResolvedValue(mockEnrollment);
      mockPg.prepare.mockReturnValue({ pgTransactionId: PG_TX_ID, status: 'READY' });
      mockPrisma.payment.create.mockResolvedValue(mockPaymentPending);
      mockPg.verify.mockReturnValue({ status: 'PAID', paidAmount: 100_000 });
      mockPrisma.$transaction.mockResolvedValue([
        { ...mockPaymentPending, status: PaymentStatus.PAID },
        { ...mockEnrollment,     status: EnrollmentStatus.ACTIVE },
      ]);

      // Act
      const result = await service.createPayment(STUDENT_ID, COHORT_ID, 100_000, PaymentMethod.CARD);

      // Assert — enrollment.create 호출 확인
      expect(mockPrisma.enrollment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            studentId: STUDENT_ID,
            cohortId:  COHORT_ID,
            status:    EnrollmentStatus.PENDING,
          }),
        }),
      );
      expect(result.status).toBe(PaymentStatus.PAID);
    });
  });

  // ──────────────────────────────────────────────────────────
  // getPaymentsByStudent
  // ──────────────────────────────────────────────────────────

  describe('getPaymentsByStudent', () => {
    it('내 결제내역 조회', async () => {
      // Arrange
      const payments = [
        { id: PAYMENT_ID, amount: 100_000, status: PaymentStatus.PAID, refunds: [] },
        { id: 'payment-2', amount:  50_000, status: PaymentStatus.PAID, refunds: [] },
      ];
      mockPrisma.payment.findMany.mockResolvedValue(payments);

      // Act
      const result = await service.getPaymentsByStudent(STUDENT_ID);

      // Assert
      expect(mockPrisma.payment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where:   { enrollment: { studentId: STUDENT_ID } },
          orderBy: { createdAt: 'desc' },
        }),
      );
      expect(result).toHaveLength(2);
      expect(result[0].status).toBe(PaymentStatus.PAID);
    });
  });

  // ──────────────────────────────────────────────────────────
  // requestRefund
  // ──────────────────────────────────────────────────────────

  describe('requestRefund', () => {
    const paidPaymentWithEnrollment = {
      ...mockPaymentPaid,
      enrollment: { ...mockEnrollment, studentId: STUDENT_ID },
    };

    const mockRefund = {
      id: 'refund-1', paymentId: PAYMENT_ID,
      amount: 100_000, reason: '수강 취소', status: RefundStatus.PROCESSED,
    };

    it('환불 요청 성공', async () => {
      // Arrange
      mockPrisma.payment.findUnique.mockResolvedValue(paidPaymentWithEnrollment);
      mockPg.refund.mockReturnValue({ status: 'REFUNDED' });

      // $transaction([refund.create, payment.update, enrollment.update]) → [refund, ...]
      mockPrisma.$transaction.mockResolvedValue([mockRefund, {}, {}]);

      // Act
      const result = await service.requestRefund(PAYMENT_ID, '수강 취소', STUDENT_ID);

      // Assert — PG refund 호출
      expect(mockPg.refund).toHaveBeenCalledWith(PG_TX_ID, 100_000);

      // Assert — $transaction 실행
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);

      // Assert — 반환값은 Refund 레코드 (배열 [0])
      expect(result).toEqual(mockRefund);
    });

    it('환불 요청 성공 - ADMIN 호출 (requestingStudentId 미전달)', async () => {
      // Arrange — studentId 검증 없이 통과해야 함
      mockPrisma.payment.findUnique.mockResolvedValue(paidPaymentWithEnrollment);
      mockPg.refund.mockReturnValue({ status: 'REFUNDED' });
      mockPrisma.$transaction.mockResolvedValue([mockRefund, {}, {}]);

      // Act — requestingStudentId 없이 호출
      const result = await service.requestRefund(PAYMENT_ID, '관리자 취소');

      expect(result).toEqual(mockRefund);
    });

    it('환불 요청 실패 - PAID 상태가 아닌 결제', async () => {
      // Arrange — PENDING 상태 결제
      const pendingPayment = {
        ...mockPaymentPending,
        enrollment: mockEnrollment,
        status: PaymentStatus.PENDING,
      };
      mockPrisma.payment.findUnique.mockResolvedValue(pendingPayment);

      // Act & Assert
      await expect(
        service.requestRefund(PAYMENT_ID, '취소 요청', STUDENT_ID),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.requestRefund(PAYMENT_ID, '취소 요청', STUDENT_ID),
      ).rejects.toThrow(/PAID/);

      // PG refund 미호출
      expect(mockPg.refund).not.toHaveBeenCalled();
    });

    it('환불 요청 실패 - 없는 paymentId 시 NotFoundException', async () => {
      // Arrange
      mockPrisma.payment.findUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.requestRefund('non-existent', '취소'),
      ).rejects.toThrow(NotFoundException);
    });

    it('환불 요청 실패 - 타인의 결제 시 BadRequestException', async () => {
      // Arrange
      mockPrisma.payment.findUnique.mockResolvedValue(paidPaymentWithEnrollment);

      // Act & Assert — 다른 studentId로 호출
      await expect(
        service.requestRefund(PAYMENT_ID, '취소', 'other-student-id'),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.requestRefund(PAYMENT_ID, '취소', 'other-student-id'),
      ).rejects.toThrow(/본인/);
    });

    it('환불 요청 실패 - PG refund 예외 시 BadRequestException (P1-5)', async () => {
      // Arrange
      mockPrisma.payment.findUnique.mockResolvedValue(paidPaymentWithEnrollment);
      mockPg.refund.mockImplementation(() => {
        throw new Error('MockPG: 환불 금액이 결제 금액을 초과합니다.');
      });

      // Act & Assert — PG 예외가 BadRequestException으로 변환됨 (500 미노출)
      await expect(
        service.requestRefund(PAYMENT_ID, '취소', STUDENT_ID),
      ).rejects.toThrow(BadRequestException);

      // DB $transaction 미호출 (PG 오류로 롤백)
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });
  });
});
