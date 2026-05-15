
---

## 4. API 엔드포인트 목록

> 모든 API는 `/api/v1` 접두사를 기본으로 한다. 인증이 필요한 엔드포인트는 `Authorization: Bearer <access_token>` 헤더를 포함해야 한다.

**권한 약어**
- `PUB` — 비인증 공개
- `STU` — 학생(STUDENT)
- `INS` — 강사(INSTRUCTOR)
- `ADM` — 관리자(ADMIN)
- `PAR` — 학부모(PARENT)

---

### 4.1 인증 (Auth)

| Method | Path | 설명 | 권한 |
|--------|------|------|------|
| `POST` | `/api/auth/register` | 회원가입 | PUB |
| `POST` | `/api/auth/login` | 로그인 (JWT 발급) | PUB |
| `POST` | `/api/auth/refresh` | Access Token 갱신 | PUB (Refresh Token 필요) |
| `POST` | `/api/auth/logout` | 로그아웃 (Refresh Token 무효화) | STU, INS, ADM, PAR |

#### POST /api/auth/register

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ email: string, password: string, name: string, role: "STUDENT"\|"PARENT"\|"INSTRUCTOR", phone?: string }` |
| **응답 201** | `{ id: uuid, email: string, name: string, role: string, created_at: string }` |
| **응답 400** | 유효성 검사 실패 (이메일 형식, 비밀번호 8자 이상 등) |
| **응답 409** | 이미 존재하는 이메일 |

#### POST /api/auth/login

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ email: string, password: string }` |
| **응답 200** | `{ access_token: string, refresh_token: string, expires_in: number, user: { id, email, name, role } }` |
| **응답 401** | 이메일 또는 비밀번호 불일치 |
| **응답 403** | 비활성 계정 |

#### POST /api/auth/refresh

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ refresh_token: string }` |
| **응답 200** | `{ access_token: string, expires_in: number }` |
| **응답 401** | 만료 또는 유효하지 않은 Refresh Token |

#### POST /api/auth/logout

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ refresh_token: string }` |
| **응답 204** | 로그아웃 성공 (No Content) |

---

### 4.2 학생 (Students)

| Method | Path | 설명 | 권한 |
|--------|------|------|------|
| `GET` | `/api/students` | 학생 목록 조회 (페이지네이션) | ADM, INS |
| `POST` | `/api/students` | 학생 등록 | ADM |
| `GET` | `/api/students/:id` | 학생 상세 조회 | ADM, INS, STU(본인) |
| `PATCH` | `/api/students/:id` | 학생 정보 수정 | ADM, STU(본인) |
| `DELETE` | `/api/students/:id` | 학생 비활성화 (Soft Delete) | ADM |

#### GET /api/students

| 항목 | 내용 |
|------|------|
| **Query Params** | `page?: number(default:1)`, `limit?: number(default:20, max:100)`, `search?: string`, `level?: string` |
| **응답 200** | `{ data: Student[], total: number, page: number, limit: number }` |

#### POST /api/students

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ email: string, password: string, name: string, phone?: string, parent_id?: uuid, level?: string, birth_date?: date }` |
| **응답 201** | `{ id: uuid, email: string, name: string, level?: string, created_at: string }` |
| **응답 400** | 유효성 검사 실패 |
| **응답 409** | 이미 존재하는 이메일 |

#### GET /api/students/:id

| 항목 | 내용 |
|------|------|
| **Path Params** | `id: uuid` |
| **응답 200** | `{ id, email, name, phone, level, birth_date, parent_id, enrollments: [...], created_at }` |
| **응답 403** | 권한 없음 (타 학생 정보 조회) |
| **응답 404** | 학생 없음 |

#### PATCH /api/students/:id

| 항목 | 내용 |
|------|------|
| **Path Params** | `id: uuid` |
| **요청 Body** | `{ name?: string, phone?: string, level?: string, birth_date?: date }` |
| **응답 200** | 수정된 학생 정보 |
| **응답 403** | 권한 없음 |
| **응답 404** | 학생 없음 |

---

### 4.3 과정/기수 (Courses & Cohorts)

| Method | Path | 설명 | 권한 |
|--------|------|------|------|
| `GET` | `/api/courses` | 강좌 목록 조회 | PUB |
| `POST` | `/api/courses` | 강좌 생성 | ADM |
| `GET` | `/api/courses/:id` | 강좌 상세 조회 | PUB |
| `PATCH` | `/api/courses/:id` | 강좌 수정 | ADM |
| `DELETE` | `/api/courses/:id` | 강좌 삭제 | ADM |
| `GET` | `/api/courses/:id/cohorts` | 강좌의 기수 목록 | PUB |
| `POST` | `/api/cohorts` | 기수 생성 | ADM |
| `GET` | `/api/cohorts/:id` | 기수 상세 조회 | PUB |
| `PATCH` | `/api/cohorts/:id` | 기수 수정 | ADM |
| `DELETE` | `/api/cohorts/:id` | 기수 삭제 | ADM |
| `GET` | `/api/cohorts/:id/sessions` | 기수의 회차 목록 | STU, INS, ADM |
| `POST` | `/api/cohorts/:id/sessions` | 회차 생성 | ADM, INS |

#### GET /api/courses

| 항목 | 내용 |
|------|------|
| **Query Params** | `page?: number`, `limit?: number`, `type?: ONLINE\|OFFLINE\|HYBRID`, `level?: string`, `is_published?: boolean` |
| **응답 200** | `{ data: Course[], total: number, page: number, limit: number }` |

#### POST /api/courses

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ title: string, level: string, type: ONLINE\|OFFLINE\|HYBRID, description?: string, thumbnail_url?: string, is_published?: boolean }` |
| **응답 201** | 생성된 Course 객체 |
| **응답 400** | 유효성 검사 실패 |

#### POST /api/cohorts

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ course_id: uuid, instructor_id: uuid, cohort_number: number, capacity: number, price: number, start_date: date, end_date: date, status?: string }` |
| **응답 201** | 생성된 Cohort 객체 |
| **응답 400** | 유효성 검사 실패 (end_date > start_date, capacity > 0 등) |

#### POST /api/cohorts/:id/sessions

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ session_number: number, title: string, date: datetime, duration_minutes?: number }` |
| **응답 201** | 생성된 Session 객체 |
| **응답 409** | 동일 기수 내 session_number 중복 |

---

### 4.4 콘텐츠 (Contents)

| Method | Path | 설명 | 권한 |
|--------|------|------|------|
| `GET` | `/api/sessions/:sessionId/contents` | 회차 콘텐츠 목록 | STU, INS, ADM |
| `POST` | `/api/sessions/:sessionId/contents` | 콘텐츠 등록 | ADM, INS |
| `GET` | `/api/contents/:id` | 콘텐츠 상세 (재생 URL 포함) | STU(수강중), INS, ADM |
| `PATCH` | `/api/contents/:id` | 콘텐츠 수정 | ADM, INS |
| `DELETE` | `/api/contents/:id` | 콘텐츠 삭제 | ADM, INS |
| `PATCH` | `/api/sessions/:sessionId/contents/reorder` | 콘텐츠 순서 변경 | ADM, INS |

#### POST /api/sessions/:sessionId/contents

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ type: VIDEO\|PDF\|LINK\|ATTACHMENT, title: string, url: string, duration_seconds?: number, sort_order?: number }` |
| **응답 201** | 생성된 Content 객체 |

#### GET /api/contents/:id

| 항목 | 내용 |
|------|------|
| **응답 200** | `{ id, type, title, url, signed_url?: string, duration_seconds, sort_order }` — VIDEO 타입은 CloudFront Signed URL 포함 |
| **응답 403** | 수강 권한 없음 (미수강생) |

#### PATCH /api/sessions/:sessionId/contents/reorder

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ orders: [{ content_id: uuid, sort_order: number }, ...] }` |
| **응답 200** | `{ updated: number }` |

---

### 4.5 출결 (Attendance)

| Method | Path | 설명 | 권한 |
|--------|------|------|------|
| `POST` | `/api/attendance` | 출석 체크 (QR 인증) | STU |
| `GET` | `/api/attendance/cohort/:cohortId` | 기수 전체 출석 현황 | ADM, INS |
| `GET` | `/api/attendance/student/:studentId` | 학생별 출석 현황 | ADM, INS, STU(본인), PAR |
| `PATCH` | `/api/attendance/:id` | 출석 상태 수동 수정 | ADM, INS |

#### POST /api/attendance (QR 체크인)

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ qr_token: string }` — QR 코드에 포함된 서명된 토큰 |
| **응답 200** | `{ id, enrollment_id, session_id, status: "PRESENT", checked_at }` |
| **응답 400** | 만료된 QR 토큰 (유효 시간: 5분) |
| **응답 403** | 해당 기수 미수강생 |
| **응답 409** | 이미 출석 처리됨 |

#### GET /api/attendance/cohort/:cohortId

| 항목 | 내용 |
|------|------|
| **Query Params** | `session_id?: uuid`, `status?: PRESENT\|ABSENT\|LATE\|EXCUSED`, `page?: number`, `limit?: number` |
| **응답 200** | `{ data: Attendance[], total: number, summary: { present: number, absent: number, late: number, excused: number } }` |

#### PATCH /api/attendance/:id

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ status: PRESENT\|ABSENT\|LATE\|EXCUSED, note?: string }` |
| **응답 200** | 수정된 Attendance 객체 |

---

### 4.6 수강 등록 (Enrollments)

| Method | Path | 설명 | 권한 |
|--------|------|------|------|
| `GET` | `/api/enrollments` | 수강 등록 목록 (필터) | ADM |
| `GET` | `/api/enrollments/:id` | 수강 등록 상세 | ADM, STU(본인) |
| `GET` | `/api/students/:id/enrollments` | 학생별 수강 목록 | ADM, INS, STU(본인), PAR |
| `POST` | `/api/enrollments/:id/cancel` | 수강 취소 | ADM, STU(본인) |

---

### 4.7 결제 (Payments)

| Method | Path | 설명 | 권한 |
|--------|------|------|------|
| `POST` | `/api/payments/prepare` | 결제 사전 등록 (merchant_uid 발급) | STU |
| `POST` | `/api/payments/verify` | 결제 검증 및 수강 등록 처리 | STU |
| `GET` | `/api/payments` | 결제 목록 조회 | ADM |
| `GET` | `/api/payments/:id` | 결제 상세 조회 | ADM, STU(본인) |
| `POST` | `/api/refunds` | 환불 요청 | STU, ADM |
| `GET` | `/api/refunds/:id` | 환불 상세 조회 | ADM, STU(본인) |
| `PATCH` | `/api/refunds/:id/process` | 환불 처리 (승인/거절) | ADM |
| `POST` | `/api/payments/webhook` | 포트원 웹훅 수신 | PUB (IP 화이트리스트) |

#### POST /api/payments/prepare

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ cohort_id: uuid, coupon_code?: string }` |
| **응답 201** | `{ merchant_uid: string, amount: number, discount_amount: number, final_amount: number, cohort: { id, title, price } }` |
| **응답 400** | 이미 수강 중인 기수 |
| **응답 404** | 기수 없음 또는 모집 마감 |

#### POST /api/payments/verify

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ imp_uid: string, merchant_uid: string }` — 포트원 imp_uid 및 가맹점 주문번호 |
| **응답 200** | `{ payment: { id, status: "PAID", final_amount }, enrollment: { id, status: "ACTIVE", cohort_id } }` |
| **응답 400** | 결제 금액 불일치 (위변조 방지) |
| **응답 409** | 이미 처리된 merchant_uid |

#### POST /api/refunds

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ payment_id: uuid, amount: number, reason: string }` |
| **응답 201** | `{ id: uuid, payment_id, amount, reason, status: "REQUESTED", requested_at }` |
| **응답 400** | 환불 금액이 결제 금액 초과 |
| **응답 404** | 결제 없음 |

#### PATCH /api/refunds/:id/process

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ action: "APPROVE"\|"REJECT", note?: string }` |
| **응답 200** | `{ id, status: "APPROVED"\|"REJECTED", processed_at, processed_by }` |

#### POST /api/payments/webhook

| 항목 | 내용 |
|------|------|
| **요청 Body** | 포트원 표준 웹훅 페이로드 `{ imp_uid, merchant_uid, status }` |
| **응답 200** | `{ received: true }` |
| **비고** | HMAC 서명 검증 필수. 멱등성 보장 (중복 웹훅 무시) |

---

### 4.8 CBT (시험)

| Method | Path | 설명 | 권한 |
|--------|------|------|------|
| `GET` | `/api/questions` | 문항 목록 조회 | ADM, INS |
| `POST` | `/api/questions` | 문항 생성 | ADM, INS |
| `GET` | `/api/questions/:id` | 문항 상세 조회 | ADM, INS |
| `PATCH` | `/api/questions/:id` | 문항 수정 | ADM, INS |
| `DELETE` | `/api/questions/:id` | 문항 비활성화 | ADM |
| `GET` | `/api/exams` | 시험 목록 조회 | ADM, INS |
| `POST` | `/api/exams` | 시험 생성 | ADM, INS |
| `GET` | `/api/exams/:id` | 시험 상세 조회 (문항 포함) | STU(수강중), INS, ADM |
| `PATCH` | `/api/exams/:id` | 시험 수정 | ADM, INS |
| `DELETE` | `/api/exams/:id` | 시험 삭제 | ADM |
| `POST` | `/api/exams/:id/questions` | 시험에 문항 추가 | ADM, INS |
| `DELETE` | `/api/exams/:id/questions/:questionId` | 시험 문항 제거 | ADM, INS |
| `POST` | `/api/exams/:id/submit` | 시험 답안 제출 | STU |
| `GET` | `/api/exams/:id/result` | 시험 결과 조회 | STU(본인), ADM, INS |
| `GET` | `/api/exams/:id/submissions` | 시험 응시 전체 목록 | ADM, INS |

#### GET /api/questions

| 항목 | 내용 |
|------|------|
| **Query Params** | `subject?: string`, `difficulty?: EASY\|MEDIUM\|HARD`, `type?: MULTIPLE_CHOICE\|SHORT_ANSWER\|TRUE_FALSE\|ESSAY`, `tags?: string[]`, `page?: number`, `limit?: number` |
| **응답 200** | `{ data: QuestionBank[], total: number }` |

#### POST /api/questions

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ subject: string, unit?: string, difficulty: EASY\|MEDIUM\|HARD, type: string, content_json: object, answer_json: object, tags?: string[] }` |
| **응답 201** | 생성된 QuestionBank 객체 |

#### POST /api/exams

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ cohort_id: uuid, title: string, time_limit?: number, mode: PRACTICE\|OFFICIAL\|MOCK, cert_type?: string, pass_score?: number, is_published?: boolean, starts_at?: datetime, ends_at?: datetime }` |
| **응답 201** | 생성된 Exam 객체 |

#### POST /api/exams/:id/submit

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ answers: { [question_id: string]: number \| string \| boolean } }` |
| **응답 200** | `{ submission_id: uuid, score?: number, total_points?: number, is_passed?: boolean, status: "SUBMITTED"\|"GRADED" }` |
| **응답 400** | 시험 시간 초과 |
| **응답 403** | 응시 권한 없음 (미수강생 또는 기간 외) |
| **응답 409** | 이미 제출 완료 |

#### GET /api/exams/:id/result

| 항목 | 내용 |
|------|------|
| **Query Params** | `student_id?: uuid` — ADM/INS만 타 학생 조회 가능 |
| **응답 200** | `{ submission_id, score, total_points, is_passed, answers_feedback: [{ question_id, correct: boolean, correct_answer, explanation }], graded_at }` |
| **응답 403** | 채점 전이거나 권한 없음 |

---

### 4.9 알림 (Notifications)

| Method | Path | 설명 | 권한 |
|--------|------|------|------|
| `GET` | `/api/notifications` | 내 알림 목록 (페이지네이션) | STU, INS, ADM, PAR |
| `GET` | `/api/notifications/unread-count` | 미읽음 알림 수 | STU, INS, ADM, PAR |
| `PATCH` | `/api/notifications/:id/read` | 알림 읽음 처리 | STU, INS, ADM, PAR |
| `PATCH` | `/api/notifications/read-all` | 전체 읽음 처리 | STU, INS, ADM, PAR |
| `POST` | `/api/notifications` | 알림 발송 (관리자) | ADM |

#### GET /api/notifications

| 항목 | 내용 |
|------|------|
| **Query Params** | `page?: number(default:1)`, `limit?: number(default:20)`, `is_read?: boolean`, `type?: string` |
| **응답 200** | `{ data: Notification[], total: number, unread_count: number }` |

#### GET /api/notifications/unread-count

| 항목 | 내용 |
|------|------|
| **응답 200** | `{ count: number }` |

#### PATCH /api/notifications/:id/read

| 항목 | 내용 |
|------|------|
| **응답 200** | `{ id, is_read: true, read_at: datetime }` |
| **응답 403** | 타 사용자의 알림 |
| **응답 404** | 알림 없음 |

#### POST /api/notifications (관리자 발송)

| 항목 | 내용 |
|------|------|
| **요청 Body** | `{ target_user_id?: uuid, target_role?: string, type: string, title: string, body: string, action_url?: string }` — target_user_id 또는 target_role 중 하나 필수 |
| **응답 201** | `{ sent_count: number, notification_ids: uuid[] }` |

---

### 4.10 공통 응답 규격

#### 성공 응답

```json
{
  "data": { ... } ,
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 150
  }
}
```

#### 에러 응답

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "email must be a valid email address",
  "timestamp": "2026-05-10T12:00:00.000Z",
  "path": "/api/auth/register"
}
```

#### HTTP 상태 코드 기준

| 코드 | 사용 시점 |
|------|-----------|
| `200 OK` | 조회/수정 성공 |
| `201 Created` | 생성 성공 |
| `204 No Content` | 삭제/로그아웃 성공 |
| `400 Bad Request` | 유효성 검사 실패 |
| `401 Unauthorized` | 인증 필요 (토큰 없음 / 만료) |
| `403 Forbidden` | 권한 없음 (인증됨, 하지만 접근 불가) |
| `404 Not Found` | 리소스 없음 |
| `409 Conflict` | 중복 리소스 (이미 존재하는 이메일, 중복 수강 등) |
| `422 Unprocessable Entity` | 비즈니스 로직 검증 실패 (예: 결제 금액 불일치) |
| `500 Internal Server Error` | 서버 오류 |

---

*이 문서는 초기 설계 단계의 기술 결정 사항을 기록합니다. 구현 진행에 따라 업데이트됩니다.*

---

## 4.11 정산 (Settlements)

> Payments 도메인에서 분리. 관리자 전용.

| Method | Path | 설명 | 권한 |
|--------|------|------|------|
| GET | /api/settlements/monthly | 월별 정산 요약 (매출·환불·순수익) | ADM |
| GET | /api/settlements/monthly/:yearMonth | 특정 월 정산 상세 (과정별·강사별 분류) | ADM |
| GET | /api/settlements/outstanding | 미수금 현황 (미납 학생·금액 목록) | ADM |
| POST | /api/settlements/outstanding/:paymentId/remind | 납부 독촉 알림 발송 | ADM |

### 요청/응답 예시

**GET /api/settlements/monthly/2026-05**
```json
{
  "yearMonth": "2026-05",
  "totalRevenue": 15000000,
  "totalRefund": 500000,
  "netIncome": 14500000,
  "byCourse": [...],
  "byInstructor": [...]
}
```
