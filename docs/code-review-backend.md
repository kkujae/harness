# 백엔드 코드 리뷰 — apps/api/src

> 리뷰어: reviewer  
> 리뷰 일시: 2025-01-10  
> 리뷰 범위: src/auth, src/course, src/student, src/payment, src/content, src/attendance  
> 결론: **REQUEST_CHANGES** (P1 이슈 6건 해결 전 머지 불가)

---

## 우선순위 분류 기준

| 등급 | 의미 |
|------|------|
| **P1** | 블로킹 — 보안·데이터 손실·런타임 크래시 위험. 머지 전 반드시 수정 |
| **P2** | 권장 — 운영 안정성·유지보수성에 영향. 다음 스프린트 전 처리 권장 |
| **P3** | 개선 — 코드 품질·일관성. 리팩토링 시 반영 |

---

## 1. auth 모듈

### P1 — refreshToken이 Access Token과 동일 Secret으로 검증됨

**파일:** `auth.service.ts` : `refreshToken()` / `issueTokens()`

**문제:**  
`issueTokens()`에서 Refresh Token 발급 시 `secret: process.env.JWT_SECRET` 을 명시하지만, Access Token은 모듈 레벨 `JwtModule.register({ secret: ... })`의 기본값을 사용한다. 결과적으로 두 토큰이 **동일한 secret**을 공유하고, Refresh Token을 Authorization 헤더에 넣으면 `JwtStrategy`가 그대로 통과시킨다. Refresh Token으로 인증된 척 API를 호출할 수 있는 **토큰 혼용 취약점**이다.

**수정 제안:**
```typescript
// 별도 REFRESH_SECRET 환경변수 분리
const refreshToken = this.jwtService.sign(payload, {
  secret: process.env.JWT_REFRESH_SECRET || 'academy-refresh-secret-dev',
  expiresIn: '7d',
});

// refreshToken()도 동일 REFRESH_SECRET으로 verify
const payload = this.jwtService.verify(token, {
  secret: process.env.JWT_REFRESH_SECRET || 'academy-refresh-secret-dev',
});
```

---

### P1 — 회원가입 시 role을 외부에서 자유롭게 지정 가능

**파일:** `auth.service.ts` : `register()` / `RegisterDto`

**문제:**  
`RegisterDto.role: Role` 이 그대로 노출되어 있어 누구든 `{ "role": "ADMIN" }` 을 전송하면 ADMIN 계정을 직접 생성할 수 있다. 일반 회원가입 경로에서 Role은 항상 `STUDENT`로 고정하거나, ADMIN 생성은 별도 관리자 전용 엔드포인트로 분리해야 한다.

**수정 제안:**
```typescript
// RegisterDto에서 role 제거, 기본값 STUDENT 고정
const user = await this.prisma.user.create({
  data: { ...dto, role: Role.STUDENT, passwordHash },
});
```

---

### P1 — 하드코딩된 Fallback Secret

**파일:** `auth.service.ts`, `auth.module.ts`, `jwt.strategy.ts`

**문제:**  
`'academy-secret-dev'` fallback이 세 파일에 산재하여 프로덕션 환경에서 환경변수 누락 시 예측 가능한 시크릿이 그대로 사용된다. `@nestjs/config`의 `ConfigService`를 사용하고 환경변수 미설정 시 **앱 시작을 중단**해야 한다.

**수정 제안:**
```typescript
// 앱 시작 시 검증
if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET 환경변수가 설정되지 않았습니다.');
}
```

---

### P2 — RegisterDto/LoginDto가 서비스 파일에 정의됨

**파일:** `auth.service.ts`

**문제:**  
DTO를 서비스 파일에 인라인으로 선언하면 `class-validator` 데코레이터를 붙이기 어렵고, 유효성 검사(`ValidationPipe`)가 동작하지 않는다. `email` 형식 검증, `password` 최소 길이 등 기본 검증이 누락된 상태다.

**수정 제안:**  
`dto/register.dto.ts`, `dto/login.dto.ts` 분리 및 `@IsEmail()`, `@MinLength(8)` 추가.

---

### P3 — `validate()` 반환 타입이 `any`

**파일:** `jwt.strategy.ts`

**문제:**  
`async validate(payload: any)` — payload 타입이 `any`로 선언되어 타입 안전성이 없다. 전용 인터페이스를 정의하는 것이 좋다.

**수정 제안:**
```typescript
interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}
async validate(payload: JwtPayload) { ... }
```

---

## 2. course 모듈

### P2 — 기수 생성 시 instructorId 존재 여부 미검증

**파일:** `course.service.ts` : `createCohort()`

**문제:**  
`dto.instructorId`를 Cohort에 연결하기 전 Instructor 레코드 존재 여부를 확인하지 않는다. 존재하지 않는 instructorId를 전달하면 Prisma Foreign Key 에러가 발생하고, 클라이언트에는 500이 반환된다.

**수정 제안:**
```typescript
const instructor = await this.prisma.instructor.findUnique({ where: { id: dto.instructorId } });
if (!instructor) throw new NotFoundException(`강사(id: ${dto.instructorId})를 찾을 수 없습니다.`);
```

---

### P2 — `@Get()` 과 `@Get(':id')` 에 HTTP 상태 코드 데코레이터 누락

**파일:** `course.controller.ts`

**문제:**  
`@Post()` 에는 별도 `@HttpCode`가 없어 201이 아닌 NestJS 기본값(201)으로 동작한다. `@Get()` 계열도 `@HttpCode(HttpStatus.OK)`를 명시하지 않아 모듈 간 응답 코드 일관성이 깨질 수 있다. (student, attendance는 명시함)

**수정 제안:**  
`@Post()` 에 `@HttpCode(HttpStatus.CREATED)` 추가.

---

### P2 — `CourseController`의 인증 가드가 `AuthGuard('jwt')`와 `JwtAuthGuard` 혼용

**파일:** `course.controller.ts`

**문제:**  
다른 모듈은 `JwtAuthGuard`(명시적 별칭)를 사용하지만 course 모듈만 `AuthGuard('jwt')`를 직접 임포트한다. 기능은 동일하나 향후 가드 교체 시 누락 지점이 된다.

**수정 제안:**  
`import { JwtAuthGuard }` 로 통일.

---

### P3 — `generateSessionDates`가 타임존을 고려하지 않음

**파일:** `course.service.ts` : `generateSessionDates()`

**문제:**  
`new Date(dto.startDate)` 는 UTC 기준으로 파싱되어, 한국 시간(KST +09:00) 자정이 UTC 이전 날로 해석될 수 있다. 장기적으로 KST 명시 파싱 또는 date-fns-tz 도입을 권장한다.

---

## 3. student 모듈

### P2 — 임시 비밀번호가 응답에 포함되지 않아 전달 수단 없음

**파일:** `student.service.ts` : `createStudent()`

**문제:**  
`tempPassword`를 생성하고 해싱하지만 이메일 발송 로직이 없으며, 응답에도 포함되지 않는다. 학생이 초기 비밀번호를 알 방법이 없다. 주석("이메일 발송 후 변경 유도")만 있고 구현이 없으므로 운영 투입 전 **이메일 발송 또는 임시 비밀번호 응답**이 필요하다.

**수정 제안:**  
최소한 응답에 `{ tempPassword }` 를 포함하거나, 이메일 발송 모듈 연동.

---

### P2 — `findAll()` 에서 `mode: 'insensitive'` 가 SQLite에서 동작 안 함

**파일:** `student.service.ts` : `findAll()`

**문제:**  
`mode: 'insensitive'` 는 PostgreSQL에서만 지원된다. 개발 환경이 SQLite라면 런타임 에러가 발생한다. 개발/프로덕션 DB가 통일되어 있거나 PostgreSQL임이 보장된 경우 무시 가능하나, 스키마 확인 필요.

---

### P3 — `passwordHash` 제거가 서비스 메서드마다 반복

**파일:** `student.service.ts`

**문제:**  
`createStudent`, `findAll`, `findById`, `updateStudent` 네 곳에서 동일한 `const { passwordHash: _, ...safeUser } = user` 패턴이 반복된다.

**수정 제안:**  
공통 유틸 함수 `omitPassword(user)` 또는 Prisma `select`로 처음부터 `passwordHash` 제외.

---

## 4. payment 모듈

### P1 — 결제 생성 흐름에 부분 실패 시 데이터 불일치 위험

**파일:** `payment.service.ts` : `createPayment()`

**문제:**  
```
Enrollment.create (PENDING)   ← 트랜잭션 바깥
→ Payment.create (PENDING)    ← 트랜잭션 바깥
→ mockPg.verify()             ← 실패 시 Payment FAILED만 업데이트
→ [Payment PAID, Enrollment ACTIVE] ← 트랜잭션
```
`mockPg.verify()` 이전 단계(Payment.create)가 트랜잭션 밖에 있으므로 verify 실패 시 **Payment는 FAILED로 업데이트되지만 Enrollment는 PENDING으로 남는다.** 이후 재결제 시도 시 `findUnique` 가 PENDING Enrollment를 반환하여 로직 충돌이 발생한다.

**수정 제안:**  
전체 흐름(`Enrollment 생성 → Payment 생성 → verify → 상태 업데이트`)을 단일 `$transaction` 으로 묶거나, verify 실패 시 Enrollment도 원복한다.

---

### P1 — MockPgService의 에러가 NestJS Exception으로 변환되지 않음

**파일:** `payment.service.ts`, `mock-pg.service.ts`

**문제:**  
`mockPg.refund()`가 알 수 없는 pgTransactionId에 대해 `throw new Error(...)` 를 발생시키지만, 이를 잡는 `try/catch`가 없다. 결과적으로 **500 Internal Server Error**가 클라이언트에 반환되며 NestJS 예외 필터를 우회한다.

**수정 제안:**
```typescript
try {
  this.mockPg.refund(payment.pgTransactionId, payment.amount);
} catch (e) {
  throw new BadRequestException('PG 환불 처리 중 오류가 발생했습니다.');
}
```

---

### P2 — 환불 중복 요청 방어 로직 없음

**파일:** `payment.service.ts` : `requestRefund()`

**문제:**  
`payment.status !== 'PAID'` 체크를 하지만 Refund 레코드가 이미 존재하는 경우(`PROCESSED`)를 별도로 검증하지 않는다. 동시에 두 요청이 들어오면 중복 환불이 발생할 수 있다(race condition).

**수정 제안:**  
Refund 레코드 존재 여부를 먼저 확인하거나, 데이터베이스 유니크 제약(`paymentId` unique on Refund)을 추가.

---

### P2 — `req.user.sub` vs `req.user.id` 불일치

**파일:** `payment.controller.ts`

**문제:**  
`const studentId: string = req.user.sub` — JwtStrategy의 `validate()`는 `{ userId: payload.sub, ... }` 를 반환하므로 `req.user.sub`은 `undefined`다. `req.user.userId`를 사용해야 한다.  
(attendance.controller.ts도 동일하게 `req.user.id` 를 사용하나 JwtStrategy 반환값은 `userId`이므로 동일한 버그다.)

**수정 제안:**
```typescript
// JwtStrategy.validate() 반환값 기준
const studentId: string = req.user.userId; // 'userId' ← payload.sub
```

---

### P3 — MockPgService가 서버 재시작 시 결제 데이터 유실

**파일:** `mock-pg.service.ts`

**문제:**  
인메모리 `Map`을 사용하므로 서버 재시작 시 기존 pgTransactionId를 가진 환불 요청이 모두 실패한다. 개발 환경 목적이므로 P3이나, 통합 테스트에서 혼란을 줄 수 있다.

**수정 제안:**  
주석으로 재시작 시 데이터 유실 한계를 문서화하거나, 테스트용 seed 데이터를 제공.

---

## 5. content 모듈

### P2 — `ContentController`에 `@Controller` 데코레이터 없음

**파일:** `content.controller.ts`

**문제:**  
다른 컨트롤러와 달리 `@Controller()` 데코레이터가 선언되지 않았다. NestJS는 `@Controller()`가 없어도 경고 없이 동작하지만, 라우트 프리픽스가 없으므로 라우트 경로가 `/sessions/:sessionId/contents` 및 `/contents/:id` 형태 그대로 루트에 등록된다. 의도적인 설계라면 모듈 주석으로 명시 필요.

**수정 제안:**  
의도적이라면 `@Controller('')`를 명시하거나, 상위 라우트가 있다면 `@Controller('api')` 등으로 구조화.

---

### P2 — `reorderContents`의 N+1 Update 성능 문제

**파일:** `content.service.ts` : `reorderContents()`

**문제:**  
`orderedIds.map((id, index) => prisma.content.update(...))` 를 `$transaction`으로 묶으면 콘텐츠 수만큼 **N개의 UPDATE 쿼리**가 발행된다. 콘텐츠가 많아지면 성능 병목이 된다.

**수정 제안:**  
Prisma의 `$executeRaw` 또는 CASE WHEN 일괄 업데이트 사용 고려. 단기적으로는 현재 구조 유지 가능하나 콘텐츠 수 상한 제한 필요.

---

### P3 — `addContent` 시 `sortOrder` 기본값 자동 계산 없음

**파일:** `content.service.ts` : `addContent()`

**문제:**  
`sortOrder` 중복 허용 주석이 있으나, 클라이언트가 `sortOrder`를 전달하지 않거나 잘못 전달하면 정렬이 무의미해진다. 신규 추가 시 `MAX(sortOrder) + 1` 자동 계산을 제공하는 것이 사용성이 좋다.

---

## 6. attendance 모듈

### P1 — `getAttendanceByStudent` 내부에서 N+1 쿼리 발생

**파일:** `attendance.service.ts` : `getAttendanceByStudent()`

**문제:**  
```typescript
for (const a of attendances) {
  // 코호트가 처음 등장할 때마다 별도 COUNT 쿼리 실행
  const totalSessions = await this.prisma.session.count({ where: { cohortId } });
}
```
학생이 N개 코호트에 수강 등록된 경우 **N번의 추가 쿼리**가 순차 실행된다. Prisma의 루프 내 `await`는 대표적인 N+1 패턴이다.

**수정 제안:**  
관련 cohort id 목록을 먼저 수집 후 `findMany` 한 번으로 세션 수를 집계한다:
```typescript
const cohortIds = [...new Set(attendances.map(a => a.session.cohortId))];
const sessionCounts = await this.prisma.session.groupBy({
  by: ['cohortId'],
  where: { cohortId: { in: cohortIds } },
  _count: { id: true },
});
```

---

### P2 — `UpdateAttendanceDto`가 컨트롤러 파일에 인라인 선언

**파일:** `attendance.controller.ts`

**문제:**  
`class UpdateAttendanceDto` 가 컨트롤러 파일 안에 선언되어 있다. `@IsEnum` 데코레이터는 있으나 `@ValidateNested`나 글로벌 `ValidationPipe`와 연동이 되는지 확인 필요. 다른 DTO들은 `dto/` 디렉토리에 분리되어 있으므로 일관성이 없다.

**수정 제안:**  
`dto/update-attendance.dto.ts` 로 분리.

---

### P2 — `getAttendanceByStudent`에서 `req.user.id` 가 아닌 `req.user.id` 사용

**파일:** `attendance.controller.ts` : `getAttendanceByStudent()`

**문제:**  
```typescript
@Request() req: { user: { id: string; role: Role } }
```
JwtStrategy의 `validate()`는 `{ userId, email, role }` 을 반환하므로 `req.user.id`는 `undefined`다. `req.user.userId` 로 변경해야 하며 STUDENT 본인 여부 검사가 **항상 false**를 반환하여 본인 검사가 무력화된다.

**수정 제안:**
```typescript
@Request() req: { user: { userId: string; role: Role } }
// ...
if (req.user.role === Role.STUDENT && req.user.userId !== studentId) {
  throw new ForbiddenException('본인의 출결 정보만 조회할 수 있습니다.');
}
```

---

## 종합 요약

| 모듈 | P1 | P2 | P3 |
|------|----|----|-----|
| auth | 3 | 1 | 1 |
| course | 0 | 2 | 1 |
| student | 0 | 2 | 1 |
| payment | 2 | 2 | 1 |
| content | 0 | 2 | 1 |
| attendance | 1 | 2 | 0 |
| **합계** | **6** | **11** | **5** |

---

## P1 요약 (머지 전 필수 수정)

| # | 위치 | 이슈 |
|---|------|------|
| 1 | `auth.service.ts` | Refresh Token과 Access Token이 동일 Secret 공유 → 토큰 혼용 취약점 |
| 2 | `auth.service.ts` | 회원가입 시 role 외부 지정 가능 → ADMIN 계정 무단 생성 가능 |
| 3 | `auth.service.ts` / `auth.module.ts` / `jwt.strategy.ts` | 하드코딩 Fallback Secret → 프로덕션 시크릿 노출 위험 |
| 4 | `payment.service.ts` | 결제 흐름 트랜잭션 누락 → Enrollment/Payment 상태 불일치 |
| 5 | `payment.service.ts` | MockPg 에러 미포획 → 500 반환 및 예외 필터 우회 |
| 6 | `attendance.service.ts` | N+1 쿼리 → 운영 환경 성능 장애 위험 |

---

## 공통 개선 권장 사항

- **`req.user.sub` → `req.user.userId`**: `payment.controller.ts`, `attendance.controller.ts` 모두 JwtStrategy 반환 키(`userId`)와 불일치. **본인 검증 로직이 무력화**되는 심각한 버그이므로 P1으로 상향 고려 필요.
- **DTO 위치 통일**: auth(서비스 내 인라인), attendance(컨트롤러 내 인라인)의 DTO를 `dto/` 디렉토리로 이동하고 `class-validator` 적용.
- **글로벌 ValidationPipe 확인**: `main.ts`에서 `useGlobalPipes(new ValidationPipe({ whitelist: true }))` 설정 여부를 확인해야 인라인 DTO의 `@IsEnum` 등이 실제로 동작한다.
