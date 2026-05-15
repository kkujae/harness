# Academy System

학원 관리 시스템 모노레포

## 구조

```
academy-system/
├─ apps/
│  ├─ web/          # Next.js 14 (서비스+어드민 통합)
│  └─ api/          # NestJS 백엔드
├─ packages/
│  └─ shared/       # 공유 타입/유틸 (@academy/shared)
├─ package.json     # 루트 (pnpm workspace)
└─ pnpm-workspace.yaml
```

## 기술 스택

| 영역 | 기술 |
|------|------|
| 프론트엔드 | Next.js 14, TypeScript, Tailwind CSS |
| 백엔드 | NestJS 10, TypeScript |
| 패키지 매니저 | pnpm (workspace) |
| 공유 패키지 | @academy/shared |

## 시작하기

```bash
# 의존성 설치
pnpm install

# 개발 서버 실행 (웹)
pnpm dev:web

# 개발 서버 실행 (API)
pnpm dev:api

# 각 앱 내에서 실행
cd apps/web && pnpm dev       # http://localhost:3000
cd apps/api && pnpm start:dev # http://localhost:3001
```

## 포트

- Web: http://localhost:3000
- API: http://localhost:3001
