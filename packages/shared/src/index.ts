// ============================================================
// @academy/shared - 공유 타입 및 유틸리티
// ============================================================

// --- 공통 API 응답 타입 ---
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// --- 페이지네이션 ---
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  meta: PaginationMeta;
}

// --- 사용자 역할 ---
export enum UserRole {
  STUDENT = 'STUDENT',
  TEACHER = 'TEACHER',
  ADMIN = 'ADMIN',
  SUPER_ADMIN = 'SUPER_ADMIN',
}

// --- 공통 엔티티 기반 타입 ---
export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

// --- 사용자 타입 ---
export interface User extends BaseEntity {
  email: string;
  name: string;
  role: UserRole;
  phone?: string;
}

// --- 학원 타입 ---
export interface Academy extends BaseEntity {
  name: string;
  address: string;
  phone: string;
  ownerId: string;
}

// --- 강의 타입 ---
export interface Course extends BaseEntity {
  title: string;
  description: string;
  academyId: string;
  teacherId: string;
  price: number;
  maxStudents: number;
}

// --- 수강 신청 타입 ---
export interface Enrollment extends BaseEntity {
  studentId: string;
  courseId: string;
  status: 'PENDING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  enrolledAt: Date;
}

// --- 유틸 함수 ---
export function formatPrice(price: number, currency = 'KRW'): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency,
  }).format(price);
}

export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}
