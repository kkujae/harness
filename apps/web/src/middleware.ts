import { NextResponse, type NextRequest } from 'next/server';
import type { BrandCode } from '@/config/brands';

// ────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────

const VALID_BRANDS: BrandCode[] = ['cnp', 'cnai'];

function isBrandCode(value: string | null | undefined): value is BrandCode {
  return VALID_BRANDS.includes(value as BrandCode);
}

/**
 * 요청에서 브랜드 코드를 결정한다.
 *
 * 우선순위:
 *  1. 개발환경: URL 쿼리파라미터 ?brand=
 *  2. hostname에 'cnai' 포함 여부
 *  3. 기존 brand 쿠키
 *  4. 기본값: cnp
 */
function resolveBrand(req: NextRequest): BrandCode {
  const { hostname } = req.nextUrl;
  const isDev =
    process.env.NODE_ENV === 'development' ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1';

  // 1) 개발환경 쿼리파라미터 지원
  if (isDev) {
    const queryBrand = req.nextUrl.searchParams.get('brand');
    if (isBrandCode(queryBrand)) return queryBrand;
  }

  // 2) hostname 기반 자동 감지
  if (hostname.includes('cnai')) return 'cnai';

  // 3) 기존 쿠키 유지
  const cookieBrand = req.cookies.get('brand')?.value;
  if (isBrandCode(cookieBrand)) return cookieBrand;

  // 4) 기본값
  return 'cnp';
}

// ────────────────────────────────────────────────────────────
// Middleware
// ────────────────────────────────────────────────────────────

export function middleware(req: NextRequest) {
  const brand = resolveBrand(req);

  const res = NextResponse.next();

  // 쿠키가 이미 올바른 값이면 재설정하지 않음 (불필요한 Set-Cookie 방지)
  const existingBrand = req.cookies.get('brand')?.value;
  if (existingBrand !== brand) {
    res.cookies.set('brand', brand, {
      path: '/',
      httpOnly: false,   // 클라이언트 JS에서도 읽을 수 있게
      sameSite: 'lax',
      // 프로덕션에서는 secure: true 권장
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 365, // 1년
    });
  }

  return res;
}

// 정적 파일, _next 내부 경로, API 라우트는 제외
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|logos|heroes|icons).*)',
  ],
};
