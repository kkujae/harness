'use client';

import { BrandProvider } from '@/lib/brand-context';

export function Providers({ children }: { children: React.ReactNode }) {
  return <BrandProvider>{children}</BrandProvider>;
}
