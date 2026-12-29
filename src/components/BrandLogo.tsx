import React from 'react';
import {
  BRAND_MARK_DARK_PATHS,
  BRAND_MARK_ORANGE_PATHS,
  BRAND_MARK_VIEWBOX,
  BRAND_NAME,
} from '@/lib/brand-mark';

export { BRAND_MARK_DARK_PATHS, BRAND_MARK_ORANGE_PATHS, BRAND_MARK_VIEWBOX };

export type BrandVariant = 'light' | 'dark';
export type BrandSize = 'sm' | 'md' | 'lg';

interface BrandMarkProps {
  variant?: BrandVariant;
  className?: string;
}

export function BrandMark({ variant = 'light', className = 'h-6 w-auto' }: BrandMarkProps) {
  const upperFill = variant === 'dark' ? '#FFFFFF' : '#111318';

  return (
    <svg
      viewBox={BRAND_MARK_VIEWBOX}
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {BRAND_MARK_DARK_PATHS.map((d, i) => (
        <path key={`u-${i}`} d={d} fill={upperFill} />
      ))}
      {BRAND_MARK_ORANGE_PATHS.map((d, i) => (
        <path key={`l-${i}`} d={d} fill="#FF4D1C" />
      ))}
    </svg>
  );
}

interface BrandLogoProps {
  variant?: BrandVariant;
  size?: BrandSize;
  className?: string;
}

const SIZE_STYLES: Record<BrandSize, { mark: string; gap: string; text: string }> = {
  sm: {
    mark: 'h-[22px] w-auto shrink-0',
    gap: 'gap-2',
    text: 'text-[15.5px] sm:text-[16px]',
  },
  md: {
    mark: 'h-7 w-auto shrink-0',
    gap: 'gap-2.5',
    text: 'text-xl',
  },
  lg: {
    mark: 'h-9 w-auto shrink-0',
    gap: 'gap-3',
    text: 'text-2xl',
  },
};

export function BrandLogo({
  variant = 'light',
  size = 'sm',
  className = '',
}: BrandLogoProps) {
  const styles = SIZE_STYLES[size];
  const textColor = variant === 'dark' ? 'text-white' : 'text-[#111318]';

  return (
    <span className={`inline-flex items-center ${styles.gap} ${className}`}>
      <BrandMark variant={variant} className={styles.mark} />
      <span
        className={`font-display italic font-bold leading-none tracking-[-0.025em] whitespace-nowrap ${styles.text} ${textColor}`}
      >
        {BRAND_NAME}
      </span>
    </span>
  );
}
