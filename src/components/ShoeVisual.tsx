'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import type { RunningShoe } from '@/lib/types';
import availableImages from '@/data/generated/available-images.json';

const AVAILABLE_IMAGE_SET = new Set<string>(availableImages);

interface ShoeVisualProps {
  shoe: RunningShoe;
  className?: string;
  showShadow?: boolean;
  priority?: boolean;
}

type Archetype = 'racer' | 'trail' | 'max' | 'trainer';

function getArchetype(shoe: RunningShoe): Archetype {
  if (shoe.terrain.includes('trail')) return 'trail';
  if (shoe.plate === 'carbon') return 'racer';
  if (shoe.stackHeelMm >= 40) return 'max';
  return 'trainer';
}

function getBrandCode(brand: string): string {
  if (brand === '910 Nineten') return '910';
  if (brand === 'New Balance') return 'NB';
  return brand.slice(0, 1).toUpperCase();
}

export function ShoeVisual({
  shoe,
  className = '',
  showShadow = true,
  priority = false,
}: ShoeVisualProps) {
  const uid = useId().replace(/:/g, '');
  const hasWebp = AVAILABLE_IMAGE_SET.has(shoe.slug);
  const imgRef = useRef<HTMLImageElement>(null);
  const [failedSlug, setFailedSlug] = useState<string | null>(null);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);

  const imgError = failedSlug === shoe.slug;
  const loaded = priority || loadedSlug === shoe.slug;

  useEffect(() => {
    if (!hasWebp || imgError) return;
    const img = imgRef.current;
    if (img?.complete && img.currentSrc) {
      if (img.naturalWidth > 0) {
        setLoadedSlug(shoe.slug);
      } else {
        setFailedSlug(shoe.slug);
      }
    }
  }, [hasWebp, imgError, shoe.slug]);

  if (hasWebp && !imgError) {
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`}>
        <img
          ref={imgRef}
          src={`${basePath}/images/shoes/${shoe.slug}.webp`}
          alt={`${shoe.brand} ${shoe.name}`}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => setLoadedSlug(shoe.slug)}
          onError={() => setFailedSlug(shoe.slug)}
          className={`h-full w-full object-contain p-0.5 transition-opacity duration-200 ${
            showShadow
              ? 'drop-shadow-[0_10px_18px_rgba(0,0,0,0.13)]'
              : 'drop-shadow-[0_4px_8px_rgba(0,0,0,0.09)]'
          } ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      </div>
    );
  }

  const archetype = getArchetype(shoe);
  const { primary, secondary, accent, outsole } = shoe.colorway;

  const isVeryDarkUpper = ['#0F172A', '#111827', '#1C1917', '#1E293B'].includes(
    primary.toUpperCase()
  );
  const isVeryLightUpper = ['#FFFFFF', '#F8FAFC', '#F1F5F9', '#E2E8F0', '#E5E7EB'].includes(
    primary.toUpperCase()
  );
  const upperBase = isVeryDarkUpper ? '#222630' : isVeryLightUpper ? '#F5F5F7' : primary;
  const upperShadow = isVeryDarkUpper ? '#12151B' : isVeryLightUpper ? '#D2D2D7' : primary;
  const midsoleTop = secondary === '#0F172A' ? '#252934' : '#FFFFFF';
  const midsoleBot = secondary === '#0F172A' ? '#161922' : '#E5E5EA';
  const outsoleColor = outsole === '#0F172A' ? '#171B24' : outsole;
  const laceColor = isVeryLightUpper ? '#424245' : 'rgba(248,250,252,0.9)';
  const plateColor = shoe.plate === 'carbon' ? '#111318' : '#6E6E73';
  const meshStroke = isVeryLightUpper ? 'rgba(29,29,31,0.12)' : 'rgba(255,255,255,0.18)';

  // Archetype geometry adjustments
  const heelStackBoost =
    archetype === 'max' ? 14 : archetype === 'racer' ? 10 : archetype === 'trail' ? 6 : 7;
  const upperTopY = archetype === 'racer' ? 54 : archetype === 'max' ? 48 : 52;
  const midsoleTopY = 104 - heelStackBoost;
  const toeMidY = archetype === 'racer' ? 96 : archetype === 'max' ? 98 : 102;
  const toeTipY = archetype === 'racer' ? 88 : 96;
  const heelBackX = archetype === 'racer' ? 20 : 28;
  const collarX = archetype === 'racer' ? 62 : 58;

  return (
    <div className={`relative flex items-center justify-center select-none ${className}`}>
      <svg
        viewBox="0 0 320 164"
        className="h-full w-full overflow-visible"
        role="img"
        aria-label={`Render sepatu ${shoe.brand} ${shoe.name} warna ${shoe.colorway.label}`}
      >
        <defs>
          {/* Studio upper shading gradient */}
          <linearGradient id={`u-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={upperBase} />
            <stop offset="55%" stopColor={upperBase} />
            <stop offset="100%" stopColor={upperShadow} />
          </linearGradient>

          {/* Studio top-light highlight */}
          <linearGradient id={`spec-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isVeryLightUpper ? '0.55' : '0.26'} />
            <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="100%" stopColor="#0F172A" stopOpacity="0.16" />
          </linearGradient>

          {/* Midsole sculpted foam gradient */}
          <linearGradient id={`m-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={midsoleTop} />
            <stop offset="68%" stopColor={midsoleTop} />
            <stop offset="100%" stopColor={midsoleBot} />
          </linearGradient>

          {/* Ambient contact shadow */}
          <radialGradient id={`sh-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(15,23,42,0.22)" />
            <stop offset="65%" stopColor="rgba(15,23,42,0.08)" />
            <stop offset="100%" stopColor="rgba(15,23,42,0)" />
          </radialGradient>

          {/* Accent gloss stripe */}
          <linearGradient id={`ac-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={accent} stopOpacity="0.92" />
            <stop offset="100%" stopColor={accent} stopOpacity="1" />
          </linearGradient>
        </defs>

        {/* Ground studio reflection shadow */}
        {showShadow && (
          <ellipse cx="164" cy="148" rx="126" ry="8.5" fill={`url(#sh-${uid})`} />
        )}

        {/* Inner collar recess */}
        <path
          d={`M ${collarX - 6} ${upperTopY + 12} C ${collarX + 18} ${upperTopY + 14}, ${collarX + 52} ${upperTopY + 16}, ${collarX + 78} ${upperTopY - 8} L ${collarX + 68} ${midsoleTopY} L ${collarX - 10} ${midsoleTopY} Z`}
          fill="#1E293B"
        />

        {/* Main Upper Body */}
        <path
          d={`
            M 39 ${midsoleTopY + 4}
            C 36 ${upperTopY + 26}, ${collarX - 14} ${upperTopY + 4}, ${collarX - 2} ${upperTopY + 2}
            C ${collarX + 11} ${upperTopY + 1}, ${collarX + 22} ${upperTopY + 20}, ${collarX + 42} ${upperTopY + 22}
            C ${collarX + 62} ${upperTopY + 24}, 126 ${upperTopY - 8}, 142 ${upperTopY - 11}
            C 156 ${upperTopY - 14}, 172 ${upperTopY + 6}, 198 ${upperTopY + 22}
            C 228 ${upperTopY + 38}, 268 ${toeMidY - 26}, 288 ${toeMidY - 12}
            C 295 ${toeMidY - 6}, 296 ${toeMidY + 4}, 287 ${toeMidY + 7}
            L 39 ${midsoleTopY + 6}
            Z
          `}
          fill={`url(#u-${uid})`}
          stroke="rgba(15,23,42,0.18)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Specular studio lighting overlay on upper */}
        <path
          d={`
            M 39 ${midsoleTopY + 4}
            C 36 ${upperTopY + 26}, ${collarX - 14} ${upperTopY + 4}, ${collarX - 2} ${upperTopY + 2}
            C ${collarX + 11} ${upperTopY + 1}, ${collarX + 22} ${upperTopY + 20}, ${collarX + 42} ${upperTopY + 22}
            C ${collarX + 62} ${upperTopY + 24}, 126 ${upperTopY - 8}, 142 ${upperTopY - 11}
            C 156 ${upperTopY - 14}, 172 ${upperTopY + 6}, 198 ${upperTopY + 22}
            C 228 ${upperTopY + 38}, 268 ${toeMidY - 26}, 288 ${toeMidY - 12}
            C 295 ${toeMidY - 6}, 296 ${toeMidY + 4}, 287 ${toeMidY + 7}
            L 39 ${midsoleTopY + 6}
            Z
          `}
          fill={`url(#spec-${uid})`}
          opacity="0.8"
        />

        {/* Padded collar lip */}
        <path
          d={`M ${collarX - 2} ${upperTopY + 3} C ${collarX + 11} ${upperTopY + 3}, ${collarX + 22} ${upperTopY + 20}, ${collarX + 42} ${upperTopY + 22} C ${collarX + 58} ${upperTopY + 23}, 122 ${upperTopY}, 136 ${upperTopY - 8}`}
          fill="none"
          stroke={isVeryLightUpper ? '#94A3B8' : 'rgba(255,255,255,0.28)'}
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Sculpted Heel Counter Overlay */}
        <path
          d={`M 38 ${midsoleTopY + 4} C 35 ${midsoleTopY - 16}, 42 ${upperTopY + 14}, 58 ${upperTopY + 18} C 64 ${upperTopY + 34}, 72 ${midsoleTopY - 10}, 86 ${midsoleTopY + 4} Z`}
          fill={isVeryDarkUpper ? '#14171F' : 'rgba(15,23,42,0.22)'}
        />

        {/* Heel pull-tab / speed wing */}
        <path
          d={`M ${collarX - 10} ${upperTopY + 6} L ${collarX - 20} ${upperTopY - 3} L ${collarX - 4} ${upperTopY + 2} Z`}
          fill={accent}
        />

        {/* Trail protective toe bumper */}
        {archetype === 'trail' && (
          <path
            d={`M 244 ${midsoleTopY + 6} C 254 ${toeMidY - 16}, 274 ${toeMidY - 17}, 288 ${toeMidY - 10} C 294 ${toeMidY - 4}, 295 ${toeMidY + 4}, 286 ${toeMidY + 6} L 244 ${midsoleTopY + 6} Z`}
            fill="#14161A"
            opacity="0.72"
          />
        )}

        {/* Dynamic engineered mesh striations */}
        <g stroke={meshStroke} strokeWidth="1" strokeLinecap="round" fill="none">
          <path d={`M 134 ${upperTopY + 18} Q 182 ${upperTopY + 34} 236 ${toeMidY - 4}`} />
          <path d={`M 116 ${upperTopY + 26} Q 172 ${upperTopY + 42} 248 ${toeMidY}`} />
          <path d={`M 96 ${midsoleTopY - 10} Q 160 ${midsoleTopY - 6} 256 ${toeMidY + 1}`} />
          <path d={`M 164 ${upperTopY + 14} L 154 ${midsoleTopY}`} />
          <path d={`M 192 ${upperTopY + 26} L 180 ${midsoleTopY}`} />
          <path d={`M 220 ${upperTopY + 38} L 208 ${midsoleTopY}`} />
        </g>

        {/* Speed Brand Vector Slash */}
        <path
          d={`
            M 100 ${midsoleTopY - 4}
            C 128 ${midsoleTopY - 20}, 168 ${upperTopY + 22}, 220 ${upperTopY + 40}
            C 194 ${upperTopY + 42}, 152 ${midsoleTopY - 2}, 116 ${midsoleTopY + 2}
            Z
          `}
          fill={`url(#ac-${uid})`}
        />
        <path
          d={`M 122 ${midsoleTopY - 1} C 150 ${midsoleTopY - 10}, 182 ${upperTopY + 32}, 212 ${upperTopY + 42}`}
          fill="none"
          stroke={accent}
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.7"
        />

        {/* Lacing Eyestay + Laces */}
        <path
          d={`M 138 ${upperTopY - 8} C 156 ${upperTopY - 4}, 178 ${upperTopY + 12}, 204 ${upperTopY + 26} L 198 ${upperTopY + 32} C 172 ${upperTopY + 18}, 152 ${upperTopY + 4}, 134 ${upperTopY} Z`}
          fill={isVeryLightUpper ? 'rgba(15,23,42,0.12)' : 'rgba(0,0,0,0.28)'}
        />
        <g stroke={laceColor} strokeWidth="2.4" strokeLinecap="round">
          <line x1="143" y1={upperTopY - 6} x2="152" y2={upperTopY + 1} />
          <line x1="156" y1={upperTopY + 1} x2="165" y2={upperTopY + 8} />
          <line x1="169" y1={upperTopY + 8} x2="178" y2={upperTopY + 16} />
          <line x1="183" y1={upperTopY + 16} x2="192" y2={upperTopY + 24} />
        </g>

        {/* Sculpted Midsole Superfoam */}
        <path
          d={`
            M ${heelBackX} ${midsoleTopY + 12}
            C ${heelBackX + 4} ${midsoleTopY - 1}, 42 ${midsoleTopY - 2}, 78 ${midsoleTopY + 2}
            C 138 ${midsoleTopY + 6}, 206 ${toeMidY + 2}, 266 ${toeTipY + 6}
            C 286 ${toeTipY + 4}, 298 ${toeTipY + 10}, 298 ${toeTipY + 18}
            C 292 ${toeMidY + 24}, 268 ${134}, 220 ${136}
            L 86 ${138}
            C 48 ${138}, 22 ${134}, ${heelBackX - 2} ${midsoleTopY + 22}
            Z
          `}
          fill={`url(#m-${uid})`}
          stroke="rgba(15,23,42,0.18)"
          strokeWidth="1"
          strokeLinejoin="round"
        />

        {/* Midsole sculpted aero groove */}
        <path
          d={`M ${heelBackX + 10} ${midsoleTopY + 15} C 78 ${midsoleTopY + 18}, 168 ${126}, 284 ${toeMidY + 15}`}
          fill="none"
          stroke={secondary === '#0F172A' ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.11)'}
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Racer cutaway speed slot & carbon/nylon plate strip */}
        {archetype === 'racer' && (
          <>
            <path
              d="M 118 128 C 148 126, 178 124, 206 123 L 202 132 C 174 134, 146 135, 114 135 Z"
              fill={accent}
              opacity="0.22"
            />
            <path
              d={`M 36 ${midsoleTopY + 18} C 102 128, 188 130, 282 ${toeMidY + 14}`}
              fill="none"
              stroke={plateColor}
              strokeWidth="4"
              strokeLinecap="round"
            />
          </>
        )}
        {shoe.plate === 'nylon' && (
          <path
            d={`M 48 ${midsoleTopY + 18} C 110 128, 186 129, 272 ${toeMidY + 14}`}
            fill="none"
            stroke={accent}
            strokeWidth="2.8"
            strokeDasharray="10 5"
            strokeLinecap="round"
            opacity="0.9"
          />
        )}

        {/* Max-cushion wave foam accent */}
        {archetype === 'max' && (
          <path
            d={`M 36 ${midsoleTopY + 14} C 82 ${midsoleTopY + 24}, 146 ${midsoleTopY + 8}, 222 ${toeMidY + 10} C 254 ${toeMidY + 14}, 276 ${toeMidY + 10}, 290 ${toeTipY + 14}`}
            fill="none"
            stroke={accent}
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.55"
          />
        )}

        {/* Multi-zone Rubber Outsole */}
        <path
          d={`
            M ${heelBackX + 2} 131
            C 36 137, 62 139, 92 138
            L 222 135
            C 256 134, 280 127, 297 ${toeTipY + 16}
            L 293 ${toeTipY + 21}
            C 276 133, 252 140, 220 141
            L 90 143
            C 56 144, 32 140, ${heelBackX} 135
            Z
          `}
          fill={outsoleColor}
        />

        {/* Trail deep rubber lugs */}
        {archetype === 'trail' && (
          <g fill={outsoleColor}>
            <polygon points="38,140 48,140 46,146 39,146" />
            <polygon points="58,142 70,142 68,148 59,148" />
            <polygon points="82,142 94,142 92,149 83,149" />
            <polygon points="108,142 120,142 118,148 109,148" />
            <polygon points="134,141 146,141 144,147 135,147" />
            <polygon points="160,140 172,140 170,146 161,146" />
            <polygon points="186,139 198,139 196,145 187,145" />
            <polygon points="212,138 224,137 222,143 213,143" />
            <polygon points="238,134 249,132 248,139 239,140" />
            <polygon points="262,127 273,123 272,131 263,133" />
          </g>
        )}

        {/* Crisp heel monogram */}
        <text
          x="52"
          y={midsoleTopY - 4}
          fill={isVeryLightUpper ? '#0F172A' : '#F8FAFC'}
          fontSize="7"
          fontWeight="800"
          textAnchor="middle"
          fontFamily="var(--font-display), sans-serif"
          opacity="0.72"
        >
          {getBrandCode(shoe.brand)}
        </text>
      </svg>
    </div>
  );
}
