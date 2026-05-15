export const brands = {
  cnp: {
    name: '코딩앤플레이',
    logo: '/logos/cnp.svg',
    primaryColor: 'indigo',
    heroMedia: '/heroes/cnp-hero.mp4',
    slogan: '코딩으로 여는 미래',
  },
  cnai: {
    name: 'C&AI 아카데미',
    logo: '/logos/cnai.svg',
    primaryColor: 'emerald',
    heroMedia: '/heroes/cnai-hero.mp4',
    slogan: 'AI로 여는 내일',
  },
} as const;

export type BrandCode = keyof typeof brands;
export type BrandConfig = (typeof brands)[BrandCode];
