// 테스트 환경에서 .env 파일을 로드한다 (main.ts의 dotenv/config 대체)
import 'dotenv/config';

import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../app.module';
import { PrismaService } from '../prisma/prisma.service';

// NestJS 앱 부트스트랩 + DB 연결에 충분한 시간 확보
const BOOTSTRAP_TIMEOUT = 60_000;
const TEST_TIMEOUT = 30_000;

describe('결제 플로우 E2E', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let accessToken: string;
  let studentId: string;  // user.id (JWT sub 값, payment.controller가 enrollment studentId로 사용)
  let cohortId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    // ValidationPipe를 활성화해야 CreatePaymentDto 검증이 실제 앱과 동일하게 동작
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    prisma = app.get(PrismaService);

    // 혹시 남아있는 이전 테스트 데이터 먼저 정리 (idempotent)
    await prisma.payment.deleteMany({});
    await prisma.enrollment.deleteMany({});
    await prisma.cohort.deleteMany({});
    await prisma.course.deleteMany({});
    await prisma.student.deleteMany({
      where: { user: { email: { in: ['e2e-inst@test.com', 'e2e-student@test.com'] } } },
    });
    await prisma.instructor.deleteMany({
      where: { user: { email: 'e2e-inst@test.com' } },
    });
    await prisma.user.deleteMany({
      where: { email: { in: ['e2e-inst@test.com', 'e2e-student@test.com'] } },
    });

    // 테스트용 강사 + 과정 + 기수 생성
    const instructor = await prisma.user.create({
      data: {
        email: 'e2e-inst@test.com',
        passwordHash: 'hash',
        name: '테스트강사',
        phone: '010-0000-0000',
        role: 'INSTRUCTOR',
        instructor: { create: { specialty: 'test' } },
      },
    });
    const course = await prisma.course.create({
      data: {
        title: 'E2E 테스트 과정',
        level: 'BEGINNER',
        type: 'SHORT',
        description: 'test',
        brandCode: 'cnp',
      },
    });
    const cohort = await prisma.cohort.create({
      data: {
        courseId: course.id,
        instructorId: instructor.id,
        cohortNumber: 1,
        capacity: 30,
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        status: 'RECRUITING',
      },
    });
    cohortId = cohort.id;
  }, BOOTSTRAP_TIMEOUT);

  afterAll(async () => {
    // 테스트 데이터 정리
    await prisma.payment.deleteMany({});
    await prisma.enrollment.deleteMany({});
    await prisma.cohort.deleteMany({});
    await prisma.course.deleteMany({});
    await prisma.student.deleteMany({});
    await prisma.instructor.deleteMany({});
    await prisma.parent.deleteMany({});
    await prisma.user.deleteMany({});
    await app.close();
  }, BOOTSTRAP_TIMEOUT);

  it('1. 회원가입 → Student 프로필 생성 확인', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'e2e-student@test.com',
        password: 'test1234',
        name: '테스트학생',
        phone: '010-1234-5678',
        role: 'STUDENT',
      });

    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeDefined();
    accessToken = res.body.accessToken;

    // Student 프로필 확인
    const user = await prisma.user.findUnique({
      where: { email: 'e2e-student@test.com' },
      include: { student: true },
    });
    expect(user).not.toBeNull();
    expect(user.student).not.toBeNull();
    expect(user.student.level).toBe('BEGINNER');

    // studentId = user.id (payment.controller는 req.user.userId = JWT sub = user.id를 enrollment.studentId로 사용)
    studentId = user.id;
  }, TEST_TIMEOUT);

  it('2. 로그인 성공', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'e2e-student@test.com', password: 'test1234' });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
  }, TEST_TIMEOUT);

  it('3. 결제 → Enrollment ACTIVE 전환', async () => {
    const res = await request(app.getHttpServer())
      .post('/payments')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ cohortId, amount: 490000, method: 'CARD' });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('PAID');

    // Enrollment 상태 확인
    // payment.controller는 req.user.userId (= user.id)를 enrollment.studentId로 넘김
    const enrollment = await prisma.enrollment.findFirst({
      where: { studentId, cohortId },
    });
    expect(enrollment).not.toBeNull();
    expect(enrollment.status).toBe('ACTIVE');
  }, TEST_TIMEOUT);
});
