# 학원 운영 시스템 기술 설계서

> 버전: 1.0.0 | 작성일: 2026-05-10 | 상태: Draft

---

## 목차

1. [기술 스택](#1-기술-스택)
2. [시스템 아키텍처 다이어그램](#2-시스템-아키텍처-다이어그램)
3. [DB 스키마 (ERD)](#3-db-스키마-erd)

---

## 1. 기술 스택

| 계층 | 기술 | 선정 근거 |
|------|------|-----------|
| **프론트엔드** | Next.js 14 + TypeScript + Tailwind CSS | 서비스 사이트(모바일 반응형)와 어드민 사이트(PC 전용)를 모노레포로 통합 관리. SSR/SSG 지원으로 SEO 최적화. Tailwind CSS로 반응형 UI 빠른 구현 가능 |
| **백엔드** | NestJS + TypeScript + Prisma ORM | TypeScript 기반 타입 안전성 확보. 모듈 구조가 DDD(Domain-Driven Design) 적용에 최적. Prisma로 DB 스키마 마이그레이션 관리 및 타입 안전 쿼리 |
| **데이터베이스** | PostgreSQL | 정산/결제 트랜잭션 ACID 보장. JSON 컬럼으로 CBT 문항 구조 저장 유연성 확보. 수평적 확장성 및 성숙한 생태계 |
| **인증** | NextAuth.js + JWT | Next.js 네이티브 통합. 소셜 로그인 확장 용이. JWT 기반 Stateless 인증으로 백엔드 부하 최소화 |
| **결제** | 포트원 (Toss Payments PG 연동) | 국내 PG사 통합 SDK. Toss Payments 간편결제/카드/계좌이체 지원. 웹훅 기반 결제 상태 동기화 |
| **동영상 스트리밍** | HLS 스트리밍 (AWS S3 + CloudFront 또는 자체 스토리지) | HLS 프로토콜로 적응형 비트레이트 스트리밍. CloudFront CDN을 통한 전 세계 레이턴시 최소화. Signed URL로 콘텐츠 접근 제어 |
| **배포** | Docker + Vercel (프론트) + Railway/AWS (백엔드) | Docker 컨테이너 환경 표준화. Vercel은 Next.js 최적화 배포 플랫폼. Railway는 초기 운영 비용 최소화, 트래픽 증가 시 AWS ECS 마이그레이션 경로 확보 |

---

## 2. 시스템 아키텍처 다이어그램

### 2.1 전체 시스템 구성도

```
┌─────────────────────────────────────────────────────────────────────────┐
│                            CLIENT LAYER                                 │
│                                                                         │
│   ┌─────────────────────────┐     ┌─────────────────────────────────┐  │
│   │    서비스 사이트          │     │        어드민 사이트              │  │
│   │  (Next.js 14 / Vercel)  │     │   (Next.js 14 / Vercel)         │  │
│   │  - 수강생용 공개 페이지   │     │   - 관리자/강사 전용 PC 화면     │  │
│   │  - 강좌 탐색/수강 신청   │     │   - 학생 관리, 정산, 성적 관리   │  │
│   │  - 동영상 강의 플레이어  │     │   - CBT 시험 출제/관리           │  │
│   │  - CBT 응시             │     │   - 결제 내역 조회               │  │
│   │  - 모바일 반응형         │     │   - PC 전용 (1280px+)           │  │
│   └─────────────┬───────────┘     └──────────────┬──────────────────┘  │
└─────────────────┼────────────────────────────────┼─────────────────────┘
                  │  HTTPS                          │  HTTPS
                  │  REST API / JSON                │  REST API / JSON
                  ▼                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         AUTHENTICATION LAYER                            │
│                                                                         │
│              ┌──────────────────────────────────────┐                  │
│              │         NextAuth.js + JWT             │                  │
│              │  - 로그인/로그아웃/세션 관리            │                  │
│              │  - Role: STUDENT / TEACHER / ADMIN    │                  │
│              │  - Access Token (15분) + Refresh      │                  │
│              │  - JWT 서명 검증 → API Gateway 전달   │                  │
│              └──────────────────┬───────────────────┘                  │
└─────────────────────────────────┼───────────────────────────────────────┘
                                  │  JWT Bearer Token
                                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                          API GATEWAY LAYER                              │
│                                                                         │
│              ┌──────────────────────────────────────┐                  │
│              │       NestJS + TypeScript             │                  │
│              │       (Railway / AWS ECS)             │                  │
│              │                                       │                  │
│              │  ┌──────────┐  ┌──────────────────┐  │                  │
│              │  │ Auth     │  │ Rate Limiting     │  │                  │
│              │  │ Guard    │  │ (throttler)       │  │                  │
│              │  └──────────┘  └──────────────────┘  │                  │
│              │                                       │                  │
│              │  ┌──────────────────────────────────┐ │                  │
│              │  │           Domain Modules          │ │                  │
│              │  │  ┌──────┐ ┌──────┐ ┌──────────┐ │ │                  │
│              │  │  │Users │ │Course│ │ Payment  │ │ │                  │
│              │  │  └──────┘ └──────┘ └──────────┘ │ │                  │
│              │  │  ┌──────┐ ┌──────┐ ┌──────────┐ │ │                  │
│              │  │  │ CBT  │ │ Grade│ │  Attend  │ │ │                  │
│              │  │  └──────┘ └──────┘ └──────────┘ │ │                  │
│              │  └──────────────────────────────────┘ │                  │
│              └──────────┬───────────────┬────────────┘                  │
└─────────────────────────┼───────────────┼──────────────────────────────┘
              ┌───────────┘               └──────────────┐
              │                                          │
              ▼                                          ▼
┌─────────────────────────┐              ┌───────────────────────────────┐
│      DATABASE LAYER     │              │       EXTERNAL SERVICES       │
│                         │              │                               │
│  ┌─────────────────────┐│              │  ┌────────────────────────┐   │
│  │    PostgreSQL        ││              │  │  포트원 (Toss Payments) │   │
│  │  (Railway / AWS RDS) ││              │  │  - 결제 요청/승인       │   │
│  │                     ││              │  │  - 웹훅: 결제 완료 콜백  │   │
│  │  - users            ││              │  │  - 환불 처리            │   │
│  │  - courses          ││              │  └────────────────────────┘   │
│  │  - enrollments      ││              │                               │
│  │  - payments         ││              │  ┌────────────────────────┐   │
│  │  - cbt_questions    ││              │  │  AWS S3 + CloudFront   │   │
│  │    (JSON 칼럼)       ││              │  │  (또는 자체 스토리지)   │   │
│  │  - attendance       ││              │  │  - 동영상 원본 업로드   │   │
│  │  - grades           ││              │  │  - HLS 변환 파일 저장  │   │
│  │                     ││              │  │  - Signed URL 발급     │   │
│  │  Prisma ORM         ││              │  │  - CloudFront CDN 배포 │   │
│  │  (Migration 관리)    ││              │  └────────────────────────┘   │
│  └─────────────────────┘│              │                               │
└─────────────────────────┘              └───────────────────────────────┘
```

### 2.2 결제 플로우 상세

```
수강생 브라우저          서비스 사이트(Next.js)       NestJS API          포트원
     │                        │                       │                    │
     │── 결제 버튼 클릭 ──────▶│                       │                    │
     │                        │── POST /payments/prepare ──▶│              │
     │                        │                       │── 결제 사전 등록 ──▶│
     │                        │                       │◀─ merchant_uid ────│
     │                        │◀── { merchant_uid } ──│                    │
     │◀── 포트원 SDK 초기화 ───│                       │                    │
     │── 결제 진행 (카드/간편) ─────────────────────────────────────────────▶│
     │◀─ 결제 완료 콜백 ────────────────────────────────────────────────────│
     │── POST /payments/verify ──────────────────────▶│                    │
     │                        │                       │── 결제 검증 요청 ──▶│
     │                        │                       │◀─ 결제 정보 응답 ───│
     │                        │                       │── DB 결제 저장      │
     │                        │                       │── 수강 등록 처리    │
     │◀─────────────────────────────────── 200 OK ────│                    │
```

### 2.3 동영상 스트리밍 플로우

```
수강생 브라우저          서비스 사이트(Next.js)       NestJS API          AWS S3 + CloudFront
     │                        │                       │                         │
     │── 강의 재생 요청 ───────▶│                       │                         │
     │                        │── GET /videos/:id/url ──▶│                      │
     │                        │                       │── 수강 권한 확인         │
     │                        │                       │── Signed URL 발급 ──────▶│
     │                        │                       │◀─ Signed URL ────────────│
     │                        │◀──── { signed_url } ──│                         │
     │◀─── HLS 재생 URL ───────│                       │                         │
     │── HLS .m3u8 요청 ────────────────────────────────────────────────────────▶│
     │◀─ 세그먼트 스트리밍 ─────────────────────────────────────────────────────│
```

---

## 3. DB 스키마 (ERD)

> PostgreSQL 기준. 모든 테이블은 Prisma ORM으로 관리하며, UUID v4를 기본 PK로 사용한다.

### 엔티티 관계 요약

```
User ──< Student >── Enrollment >── Payment >── Refund
         │                │
         │                └─── Attendance
         │
         Parent (User의 역할 확장)
         Instructor (User의 역할 확장)

Course ──< Cohort >── Session >── Content
              │
              └─── Exam >── ExamQuestion >── QuestionBank
                       │
                       └─── ExamSubmission

Cohort ──< Enrollment
Student ──< Enrollment

Notification → User (target)
```

---

### 3.1 User

> 모든 사용자 계정의 기반 테이블. 역할(role)에 따라 Student / Parent / Instructor 프로필이 연결된다.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT gen_random_uuid() | 사용자 고유 식별자 |
| `email` | `VARCHAR(255)` | UNIQUE, NOT NULL | 로그인 이메일 |
| `password_hash` | `VARCHAR(255)` | NOT NULL | bcrypt 해시 (소셜 로그인 시 빈 문자열 허용) |
| `role` | `ENUM('STUDENT','PARENT','INSTRUCTOR','ADMIN')` | NOT NULL | 사용자 역할 |
| `name` | `VARCHAR(100)` | NOT NULL | 실명 |
| `phone` | `VARCHAR(20)` | NULLABLE | 연락처 |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT true | 계정 활성 상태 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 가입일시 |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 최종 수정일시 |

**인덱스:** `email` (UNIQUE), `role`

---

### 3.2 Student

> User 중 role=STUDENT인 사용자의 추가 프로필.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `user_id` | `UUID` | PK, FK → User.id ON DELETE CASCADE | 사용자 참조 |
| `parent_id` | `UUID` | FK → Parent.user_id, NULLABLE | 연결된 학부모 (미성년자의 경우) |
| `level` | `VARCHAR(50)` | NULLABLE | 학습 수준 (예: 초급, 중급, 고급) |
| `birth_date` | `DATE` | NULLABLE | 생년월일 (미성년자 판단용) |

**인덱스:** `parent_id`

---

### 3.3 Parent

> User 중 role=PARENT인 사용자의 추가 프로필.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `user_id` | `UUID` | PK, FK → User.id ON DELETE CASCADE | 사용자 참조 |

---

### 3.4 Instructor

> User 중 role=INSTRUCTOR인 사용자의 추가 프로필.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `user_id` | `UUID` | PK, FK → User.id ON DELETE CASCADE | 사용자 참조 |
| `specialty` | `VARCHAR(200)` | NULLABLE | 전문 분야 (예: 수학, 영어, 코딩) |
| `bio` | `TEXT` | NULLABLE | 강사 소개 |

---

### 3.5 Course

> 강좌 마스터. 실제 운영 단위는 Cohort(기수).

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT gen_random_uuid() | 강좌 고유 식별자 |
| `title` | `VARCHAR(200)` | NOT NULL | 강좌명 |
| `level` | `VARCHAR(50)` | NOT NULL | 난이도 (예: 초급, 중급, 고급) |
| `type` | `ENUM('ONLINE','OFFLINE','HYBRID')` | NOT NULL | 수업 방식 |
| `description` | `TEXT` | NULLABLE | 강좌 설명 |
| `thumbnail_url` | `VARCHAR(500)` | NULLABLE | 대표 이미지 URL |
| `is_published` | `BOOLEAN` | NOT NULL, DEFAULT false | 공개 여부 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 생성일시 |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 수정일시 |

**인덱스:** `type`, `level`, `is_published`

---

### 3.6 Cohort

> 강좌의 실제 운영 단위(기수). 동일 Course를 여러 기수로 운영 가능.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT gen_random_uuid() | 기수 고유 식별자 |
| `course_id` | `UUID` | FK → Course.id ON DELETE RESTRICT, NOT NULL | 연결된 강좌 |
| `instructor_id` | `UUID` | FK → Instructor.user_id ON DELETE RESTRICT, NOT NULL | 담당 강사 |
| `cohort_number` | `INTEGER` | NOT NULL | 기수 번호 (1기, 2기...) |
| `capacity` | `INTEGER` | NOT NULL, CHECK (capacity > 0) | 최대 수강 인원 |
| `price` | `INTEGER` | NOT NULL, CHECK (price >= 0) | 수강료 (원 단위) |
| `start_date` | `DATE` | NOT NULL | 개강일 |
| `end_date` | `DATE` | NOT NULL | 종강일 |
| `status` | `ENUM('OPEN','CLOSED','IN_PROGRESS','COMPLETED','CANCELLED')` | NOT NULL, DEFAULT 'OPEN' | 기수 상태 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 생성일시 |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 수정일시 |

**제약:** `CHECK (end_date > start_date)`  
**인덱스:** `course_id`, `instructor_id`, `status`

---

### 3.7 Session

> Cohort(기수)를 구성하는 개별 수업 회차.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT gen_random_uuid() | 회차 고유 식별자 |
| `cohort_id` | `UUID` | FK → Cohort.id ON DELETE CASCADE, NOT NULL | 소속 기수 |
| `session_number` | `INTEGER` | NOT NULL, CHECK (session_number > 0) | 회차 번호 |
| `title` | `VARCHAR(200)` | NOT NULL | 회차 제목 |
| `date` | `TIMESTAMPTZ` | NOT NULL | 수업 일시 |
| `duration_minutes` | `INTEGER` | NULLABLE | 수업 시간(분) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 생성일시 |

**제약:** `UNIQUE (cohort_id, session_number)`  
**인덱스:** `cohort_id`, `date`

---

### 3.8 Content

> Session에 첨부되는 학습 자료 (동영상, PDF, 링크 등).

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT gen_random_uuid() | 콘텐츠 고유 식별자 |
| `session_id` | `UUID` | FK → Session.id ON DELETE CASCADE, NOT NULL | 소속 회차 |
| `type` | `ENUM('VIDEO','PDF','LINK','ATTACHMENT')` | NOT NULL | 콘텐츠 유형 |
| `title` | `VARCHAR(200)` | NOT NULL | 콘텐츠 제목 |
| `url` | `VARCHAR(1000)` | NOT NULL | 콘텐츠 URL (S3 경로 또는 외부 링크) |
| `duration_seconds` | `INTEGER` | NULLABLE | 동영상 길이(초), VIDEO 타입만 유효 |
| `sort_order` | `INTEGER` | NOT NULL, DEFAULT 0 | 정렬 순서 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 생성일시 |

**인덱스:** `session_id`, `(session_id, sort_order)`

---

### 3.9 Enrollment

> 학생의 기수 수강 등록 정보.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT gen_random_uuid() | 등록 고유 식별자 |
| `student_id` | `UUID` | FK → Student.user_id ON DELETE RESTRICT, NOT NULL | 수강 학생 |
| `cohort_id` | `UUID` | FK → Cohort.id ON DELETE RESTRICT, NOT NULL | 수강 기수 |
| `status` | `ENUM('PENDING','ACTIVE','EXPIRED','CANCELLED','REFUNDED')` | NOT NULL, DEFAULT 'PENDING' | 수강 상태 |
| `enrolled_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 등록일시 |
| `expires_at` | `TIMESTAMPTZ` | NULLABLE | 수강 만료일시 (기간제 수강의 경우) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 생성일시 |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 수정일시 |

**제약:** `UNIQUE (student_id, cohort_id)`  
**인덱스:** `student_id`, `cohort_id`, `status`

---

### 3.10 Payment

> 수강 등록에 대한 결제 정보.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT gen_random_uuid() | 결제 고유 식별자 |
| `enrollment_id` | `UUID` | FK → Enrollment.id ON DELETE RESTRICT, NOT NULL | 연결된 등록 |
| `amount` | `INTEGER` | NOT NULL, CHECK (amount > 0) | 결제 금액 (원 단위) |
| `discount_amount` | `INTEGER` | NOT NULL, DEFAULT 0, CHECK (discount_amount >= 0) | 할인 금액 |
| `final_amount` | `INTEGER` | NOT NULL, CHECK (final_amount >= 0) | 실결제 금액 (amount - discount_amount) |
| `method` | `ENUM('CARD','BANK_TRANSFER','VIRTUAL_ACCOUNT','EASY_PAY')` | NOT NULL | 결제 수단 |
| `status` | `ENUM('PENDING','PAID','FAILED','CANCELLED','REFUNDED','PARTIAL_REFUNDED')` | NOT NULL, DEFAULT 'PENDING' | 결제 상태 |
| `pg_transaction_id` | `VARCHAR(200)` | UNIQUE, NULLABLE | PG사(포트원) 트랜잭션 ID |
| `merchant_uid` | `VARCHAR(200)` | UNIQUE, NOT NULL | 가맹점 주문번호 |
| `paid_at` | `TIMESTAMPTZ` | NULLABLE | 결제 완료일시 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 생성일시 |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 수정일시 |

**인덱스:** `enrollment_id`, `status`, `pg_transaction_id`, `merchant_uid`

---

### 3.11 Refund

> 결제에 대한 환불 정보.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT gen_random_uuid() | 환불 고유 식별자 |
| `payment_id` | `UUID` | FK → Payment.id ON DELETE RESTRICT, NOT NULL | 원결제 참조 |
| `amount` | `INTEGER` | NOT NULL, CHECK (amount > 0) | 환불 금액 |
| `reason` | `TEXT` | NOT NULL | 환불 사유 |
| `status` | `ENUM('REQUESTED','APPROVED','REJECTED','COMPLETED')` | NOT NULL, DEFAULT 'REQUESTED' | 환불 상태 |
| `requested_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 환불 요청일시 |
| `processed_at` | `TIMESTAMPTZ` | NULLABLE | 환불 처리일시 |
| `processed_by` | `UUID` | FK → User.id, NULLABLE | 처리 관리자 |
| `pg_refund_id` | `VARCHAR(200)` | NULLABLE | PG사 환불 트랜잭션 ID |

**인덱스:** `payment_id`, `status`

---

### 3.12 Attendance

> 학생의 회차별 출석 정보.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT gen_random_uuid() | 출석 고유 식별자 |
| `enrollment_id` | `UUID` | FK → Enrollment.id ON DELETE CASCADE, NOT NULL | 수강 등록 참조 |
| `session_id` | `UUID` | FK → Session.id ON DELETE CASCADE, NOT NULL | 회차 참조 |
| `status` | `ENUM('PRESENT','ABSENT','LATE','EXCUSED')` | NOT NULL | 출석 상태 |
| `checked_at` | `TIMESTAMPTZ` | NULLABLE | 출석 체크 일시 |
| `note` | `VARCHAR(500)` | NULLABLE | 비고 (지각/결석 사유 등) |

**제약:** `UNIQUE (enrollment_id, session_id)`  
**인덱스:** `enrollment_id`, `session_id`

---

### 3.13 QuestionBank

> CBT 시험 문제 은행. 문항 내용과 정답은 JSON으로 저장하여 다양한 문항 유형 지원.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT gen_random_uuid() | 문항 고유 식별자 |
| `subject` | `VARCHAR(100)` | NOT NULL | 과목 (예: 수학, 영어) |
| `unit` | `VARCHAR(100)` | NULLABLE | 단원/챕터 |
| `difficulty` | `ENUM('EASY','MEDIUM','HARD')` | NOT NULL | 난이도 |
| `type` | `ENUM('MULTIPLE_CHOICE','SHORT_ANSWER','TRUE_FALSE','ESSAY')` | NOT NULL | 문항 유형 |
| `content_json` | `JSONB` | NOT NULL | 문항 내용 (질문, 보기 등) |
| `answer_json` | `JSONB` | NOT NULL | 정답 및 해설 |
| `tags` | `TEXT[]` | NOT NULL, DEFAULT '{}' | 태그 배열 |
| `created_by` | `UUID` | FK → User.id, NOT NULL | 출제자 |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT true | 활성 여부 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 생성일시 |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 수정일시 |

**인덱스:** `subject`, `difficulty`, `type`, GIN index on `tags`

**content_json 예시 (MULTIPLE_CHOICE):**
```json
{
  "question": "다음 중 올바른 것은?",
  "choices": ["선택지1", "선택지2", "선택지3", "선택지4"],
  "image_url": null
}
```

**answer_json 예시:**
```json
{
  "correct_index": 2,
  "explanation": "선택지3이 정답인 이유..."
}
```

---

### 3.14 Exam

> 특정 Cohort에서 진행하는 시험.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT gen_random_uuid() | 시험 고유 식별자 |
| `cohort_id` | `UUID` | FK → Cohort.id ON DELETE RESTRICT, NOT NULL | 소속 기수 |
| `title` | `VARCHAR(200)` | NOT NULL | 시험 제목 |
| `time_limit` | `INTEGER` | NULLABLE, CHECK (time_limit > 0) | 제한 시간 (분), NULL이면 무제한 |
| `mode` | `ENUM('PRACTICE','OFFICIAL','MOCK')` | NOT NULL | 시험 모드 |
| `cert_type` | `VARCHAR(100)` | NULLABLE | 자격증 유형 (자격증 대비 시험의 경우) |
| `pass_score` | `INTEGER` | NULLABLE, CHECK (pass_score >= 0 AND pass_score <= 100) | 합격 기준 점수 |
| `is_published` | `BOOLEAN` | NOT NULL, DEFAULT false | 공개 여부 |
| `starts_at` | `TIMESTAMPTZ` | NULLABLE | 응시 가능 시작일시 |
| `ends_at` | `TIMESTAMPTZ` | NULLABLE | 응시 마감일시 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 생성일시 |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 수정일시 |

**인덱스:** `cohort_id`, `is_published`

---

### 3.15 ExamQuestion

> 시험과 문항의 다대다 연결 (순서 및 배점 포함).

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `exam_id` | `UUID` | FK → Exam.id ON DELETE CASCADE, NOT NULL | 시험 참조 |
| `question_id` | `UUID` | FK → QuestionBank.id ON DELETE RESTRICT, NOT NULL | 문항 참조 |
| `sort_order` | `INTEGER` | NOT NULL, CHECK (sort_order > 0) | 문항 출제 순서 |
| `points` | `INTEGER` | NOT NULL, DEFAULT 1, CHECK (points > 0) | 배점 |

**제약:** `PRIMARY KEY (exam_id, question_id)`  
**인덱스:** `exam_id`, `(exam_id, sort_order)`

---

### 3.16 ExamSubmission

> 학생의 시험 응시 결과.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT gen_random_uuid() | 응시 고유 식별자 |
| `exam_id` | `UUID` | FK → Exam.id ON DELETE RESTRICT, NOT NULL | 시험 참조 |
| `student_id` | `UUID` | FK → Student.user_id ON DELETE RESTRICT, NOT NULL | 응시 학생 |
| `answers_json` | `JSONB` | NOT NULL | 학생 답안 (문항ID → 답 매핑) |
| `score` | `NUMERIC(5,2)` | NULLABLE, CHECK (score >= 0) | 획득 점수 |
| `total_points` | `INTEGER` | NULLABLE | 만점 기준 |
| `is_passed` | `BOOLEAN` | NULLABLE | 합격 여부 |
| `status` | `ENUM('IN_PROGRESS','SUBMITTED','GRADED','CANCELLED')` | NOT NULL, DEFAULT 'IN_PROGRESS' | 응시 상태 |
| `started_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 응시 시작일시 |
| `submitted_at` | `TIMESTAMPTZ` | NULLABLE | 제출일시 |
| `graded_at` | `TIMESTAMPTZ` | NULLABLE | 채점 완료일시 |

**제약:** `UNIQUE (exam_id, student_id)` — 시험당 1회 응시 원칙 (재응시 허용 시 제거)  
**인덱스:** `exam_id`, `student_id`, `status`

**answers_json 예시:**
```json
{
  "question_uuid_1": 2,
  "question_uuid_2": "단답형 응답 텍스트",
  "question_uuid_3": true
}
```

---

### 3.17 Notification

> 사용자에게 발송되는 알림 내역.

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| `id` | `UUID` | PK, DEFAULT gen_random_uuid() | 알림 고유 식별자 |
| `target_user_id` | `UUID` | FK → User.id ON DELETE CASCADE, NOT NULL | 수신 대상 사용자 |
| `type` | `ENUM('PAYMENT','ENROLLMENT','ATTENDANCE','EXAM','SYSTEM','ANNOUNCEMENT')` | NOT NULL | 알림 유형 |
| `title` | `VARCHAR(200)` | NOT NULL | 알림 제목 |
| `body` | `TEXT` | NOT NULL | 알림 본문 |
| `is_read` | `BOOLEAN` | NOT NULL, DEFAULT false | 읽음 여부 |
| `action_url` | `VARCHAR(500)` | NULLABLE | 클릭 시 이동 URL |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT now() | 생성일시 |
| `read_at` | `TIMESTAMPTZ` | NULLABLE | 읽음 처리 일시 |

**인덱스:** `target_user_id`, `(target_user_id, is_read)`, `created_at`

---

### 3.18 엔티티 관계 다이어그램 (텍스트)

```
User (1) ──────── (1) Student ──< (N) Enrollment
  │                      │              │
  │ (1)               FK parent_id    (1)│
  ├── Parent ◀───────────┘              │
  │                                    (1)
  └── Instructor (1) ──< (N) Cohort    Payment (1) ──< (N) Refund
                               │
                    ┌──────────┼──────────┐
                   (N)        (N)        (N)
                  Session    Exam    Enrollment
                    │          │
                   (N)    ┌────┴────┐
                 Content  │        │
                      ExamQuestion  ExamSubmission
                          │
                     QuestionBank

Notification ──> User (target_user_id)
Attendance: Enrollment + Session 교차
```

---

### 3.19 공통 설계 원칙

| 원칙 | 내용 |
|------|------|
| **PK** | UUID v4 (`gen_random_uuid()`) — 추측 불가, 분산 환경 충돌 없음 |
| **Soft Delete** | 필요 시 `is_active` 또는 `status=CANCELLED` 사용 (물리 삭제 최소화) |
| **타임스탬프** | 모든 주요 테이블에 `created_at`, `updated_at` 포함. `TIMESTAMPTZ`로 시간대 정보 보존 |
| **금액** | `INTEGER` (원 단위, 소수 없음). 외화 지원 필요 시 `NUMERIC(12,2)` + currency 컬럼으로 확장 |
| **JSON 컬럼** | `JSONB` 사용 (인덱싱 가능). 구조가 고정될 경우 별도 컬럼으로 정규화 검토 |
| **ENUM** | PostgreSQL 네이티브 ENUM 또는 Prisma `enum` 사용. 값 추가 시 마이그레이션 필요 |
| **마이그레이션** | Prisma Migrate로 버전 관리. `prisma/migrations/` 디렉토리에 SQL 히스토리 보존 |

---

*이 문서는 초기 설계 단계의 기술 결정 사항을 기록합니다. 구현 진행에 따라 업데이트됩니다.*

---

## 3.18 InstructorMemo (강사 관찰 메모)

| 칼럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| id | UUID | PK, DEFAULT gen_random_uuid() | |
| instructor_id | UUID | FK → Instructor.user_id, NOT NULL | 작성 강사 |
| student_id | UUID | FK → Student.user_id, NOT NULL | 대상 학생 |
| cohort_id | UUID | FK → Cohort.id, NOT NULL | 해당 기수 |
| content | TEXT | NOT NULL | 메모 내용 |
| created_at | TIMESTAMPTZ | DEFAULT now() | |

- 인덱스: `(student_id, cohort_id)` — 학생-기수별 메모 조회

## 3.19 CheatingLog (부정행위 이탈 이력)

| 칼럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| id | UUID | PK, DEFAULT gen_random_uuid() | |
| submission_id | UUID | FK → ExamSubmission.id, NOT NULL | 해당 시험 응시 |
| event_type | VARCHAR(20) | NOT NULL, CHECK IN ('TAB_LEAVE','FULLSCREEN_EXIT','COPY_ATTEMPT') | 이벤트 유형 |
| left_at | TIMESTAMPTZ | NOT NULL | 이탈 시각 |
| returned_at | TIMESTAMPTZ | | 복귀 시각 (null이면 미복귀) |

- 인덱스: `(submission_id)` — 응시별 이탈 이력 조회
