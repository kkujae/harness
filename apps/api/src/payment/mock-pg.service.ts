import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';

export interface PgPrepareResult {
  pgTransactionId: string;
  status: 'READY';
}

export interface PgVerifyResult {
  status: 'PAID';
  paidAmount: number;
}

export interface PgRefundResult {
  status: 'REFUNDED';
}

/**
 * Mock PG(Payment Gateway) 서비스.
 * 실제 PG 연동 없이 결제 흐름을 시뮬레이션한다.
 */
@Injectable()
export class MockPgService {
  /** 내부 트랜잭션 저장소 (메모리) */
  private readonly store = new Map<string, { amount: number }>();

  /**
   * 결제 준비 — pgTransactionId 발급
   * @param orderId  주문 식별자 (merchantUid)
   * @param amount   결제 금액
   */
  prepare(orderId: string, amount: number): PgPrepareResult {
    const pgTransactionId = `mock-${randomUUID()}`;
    this.store.set(pgTransactionId, { amount });
    return { pgTransactionId, status: 'READY' };
  }

  /**
   * 결제 검증 — PAID 상태 반환
   * @param pgTransactionId  준비 단계에서 발급된 트랜잭션 ID
   */
  verify(pgTransactionId: string): PgVerifyResult {
    const tx = this.store.get(pgTransactionId);
    if (!tx) {
      throw new Error(`MockPG: 알 수 없는 pgTransactionId(${pgTransactionId})`);
    }
    return { status: 'PAID', paidAmount: tx.amount };
  }

  /**
   * 환불 처리
   * @param pgTransactionId  환불 대상 트랜잭션 ID
   * @param amount           환불 금액
   */
  refund(pgTransactionId: string, amount: number): PgRefundResult {
    if (!this.store.has(pgTransactionId)) {
      throw new Error(`MockPG: 알 수 없는 pgTransactionId(${pgTransactionId})`);
    }
    const tx = this.store.get(pgTransactionId)!;
    if (amount > tx.amount) {
      throw new Error(`MockPG: 환불 금액(${amount})이 결제 금액(${tx.amount})을 초과합니다.`);
    }
    return { status: 'REFUNDED' };
  }
}
