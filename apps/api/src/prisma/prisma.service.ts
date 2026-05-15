import { Injectable, OnModuleInit, OnModuleDestroy, InternalServerErrorException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

/**
 * PrismaService — Prisma 7 + pg Driver Adapter
 *
 * Prisma 7부터 PrismaClient는 Driver Adapter를 통해 DB에 연결한다.
 * PostgreSQL 연결에는 @prisma/adapter-pg (pg Pool 기반)를 사용한다.
 *
 * 참고: https://pris.ly/d/prisma7-client-config
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new InternalServerErrorException(
        'DATABASE_URL 환경변수가 설정되지 않았습니다.',
      );
    }

    const adapter = new PrismaPg({ connectionString: url });
    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
