'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from 'react';
import { brands, type BrandCode, type BrandConfig } from '@/config/brands';

// ────────────────────────────────────────────────────────────
// Context types
// ────────────────────────────────────────────────────────────

interface BrandContextValue {
  code: BrandCode;
  config: BrandConfig;
}

// ────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────

const DEFAULT_BRAND: BrandCode = 'cnp';

/** 문자열이 유효한 BrandCode인지 확인 */
function isBrandCode(value: string | null | undefined): value is BrandCode {
  return value === 'cnp' || value === 'cnai';
}

/**
 * 쿠키 문자열에서 특정 키 값을 파싱
 * – document.cookie 포맷: "key1=val1; key2=val2"
 */
function parseCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(
    new RegExp('(?:^|; )' + name + '=([^;]*)')
  );
  return match ? decodeURIComponent(match[1]) : null;
}

/** URL 쿼리파라미터에서 brand 값을 읽음 */
function parseBrandFromQuery(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  return params.get('brand');
}

/**
 * 최종 브랜드 결정 우선순위:
 *  1. URL 쿼리파라미터 (?brand=)
 *  2. 쿠키 (brand=)
 *  3. 기본값 (cnp)
 */
function resolveBrand(): BrandCode {
  const fromQuery = parseBrandFromQuery();
  if (isBrandCode(fromQuery)) return fromQuery;

  const fromCookie = parseCookie('brand');
  if (isBrandCode(fromCookie)) return fromCookie;

  return DEFAULT_BRAND;
}

// ────────────────────────────────────────────────────────────
// Context & Provider
// ────────────────────────────────────────────────────────────

const BrandContext = createContext<BrandContextValue>({
  code: DEFAULT_BRAND,
  config: brands[DEFAULT_BRAND],
});

interface BrandProviderProps {
  /** 서버(미들웨어)에서 결정한 초기 브랜드 코드 (optional) */
  initialBrand?: BrandCode;
  children: ReactNode;
}

export function BrandProvider({ initialBrand, children }: BrandProviderProps) {
  const [code, setCode] = useState<BrandCode>(
    initialBrand ?? DEFAULT_BRAND
  );

  useEffect(() => {
    // 클라이언트 마운트 후 쿠키/쿼리 우선 적용
    const resolved = resolveBrand();
    setCode(resolved);
  }, []);

  const value: BrandContextValue = {
    code,
    config: brands[code],
  };

  return (
    <BrandContext.Provider value={value}>
      {children}
    </BrandContext.Provider>
  );
}

// ────────────────────────────────────────────────────────────
// Hook
// ────────────────────────────────────────────────────────────

/**
 * 현재 활성 브랜드 코드와 설정을 반환한다.
 *
 * @example
 * const { code, config } = useBrand();
 * // code  → 'cnp' | 'cnai'
 * // config.name, config.primaryColor, config.slogan …
 */
export function useBrand(): BrandContextValue {
  return useContext(BrandContext);
}
