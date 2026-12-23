'use client';

import React, { useId } from 'react';
import type { RunningShoe } from '@/lib/types';
import availableImages from '@/data/generated/available-images.json';

const AVAILABLE_IMAGE_SET = new Set<string>(availableImages);

interface ShoeVisualProps {
  shoe: RunningShoe;
  className?: string;
  showShadow?: boolean;
  priority?: boolean;
}

function getBrandStrokeInitial(brand: string): string {
  if (brand === '910 Nineten') return '910';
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

  if (hasWebp) {
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`}>
        <img
          src={`${basePath}/images/shoes/${shoe.slug}.webp`}
          alt={`${shoe.brand} ${shoe.name}`}
          loading={priority ? 'eager' : 'lazy'}
          className="h-full w-full object-contain drop-shadow-[0_14px_22px_rgba(15,23,42,0.14)]"
        />
      </div>
    );
  }

  const { primary, secondary, accent, outsole } = shoe.colorway;
  const isTrail = shoe.terrain.includes('trail');
  const isPlated = shoe.plate !== 'none';
  const isCarbon = shoe.plate === 'carbon';

  // Scale midsole thickness realistically with stackHeelMm (30–46 mm)
  const stackNorm = Math.max(0, Math.min(1, (shoe.stackHeelMm - 30) / 16));
  const midsoleExtra = Math.round(stackNorm * 13); // 0..13 SVG units
  const upperShift = Math.round(stackNorm * 5);

  const upperBg = primary.toUpperCase() === '#FFFFFF' || primary.toUpperCase() === '#F8FAFC'
    ? '#F4F4F5'
    : primary;
  const isLightUpper =
    upperBg.toUpperCase() === '#F4F4F5' ||
    upperBg.toUpperCase() === '#F1F5F9' ||
    upperBg.toUpperCase() === '#E2E8F0' ||
    upperBg.toUpperCase() === '#E5E7EB' ||
    upperBg.toUpperCase() === '#B8F200';
  const meshLineColor = isLightUpper ? 'rgba(15,23,42,0.09)' : 'rgba(255,255,255,0.16)';
  const outlineColor = isLightUpper ? 'rgba(15,23,42,0.18)' : 'rgba(15,23,42,0.12)';
  const plateColor = isCarbon ? '#0F172A' : '#64748B';
  const midsoleStroke = 'rgba(15,23,42,0.12)';

  const heelTopY = 58 - upperShift;
  const collarLowY = 66 - upperShift;
  const midTopY = 98 - midsoleExtra;
  const toeTopY = 104 - Math.round(midsoleExtra * 0.55);
  const midBotY = 126;
  const toeBotY = 120;

  return (
    <div className={`relative flex items-center justify-center select-none ${className}`}>
      <svg
        viewBox="0 0 280 156"
        className="h-full w-full overflow-visible"
        role="img"
        aria-label={`Ilustrasi sepatu ${shoe.brand} ${shoe.name} warna ${shoe.colorway.label}`}
      >
        <defs>
          <linearGradient id={`upper-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={upperBg} />
            <stop offset="100%" stopColor={upperBg} stopOpacity="0.88" />
          </linearGradient>
          <linearGradient id={`mid-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={secondary} />
            <stop offset="100%" stopColor={secondary === '#FFFFFF' ? '#EEF2F6' : secondary} />
          </linearGradient>
          <radialGradient id={`shadow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(15,23,42,0.22)" />
            <stop offset="70%" stopColor="rgba(15,23,42,0.08)" />
            <stop offset="100%" stopColor="rgba(15,23,42,0)" />
          </radialGradient>
        </defs>

        {/* Ground contact shadow */}
        {showShadow && (
          <ellipse cx="142" cy="141" rx="108" ry="8.5" fill={`url(#shadow-${uid})`} />
        )}

        {/* Shoe upper silhouette */}
        <path
          d={`
            M 34 ${midTopY + 3}
            C 30 ${heelTopY + 18}, 37 ${heelTopY - 2}, 49 ${heelTopY - 1}
            C 58 ${heelTopY}, 66 ${collarLowY}, 84 ${collarLowY + 4}
            C 102 ${collarLowY + 7}, 115 ${collarLowY - 12}, 126 ${collarLowY - 14}
            C 138 ${collarLowY - 16}, 152 ${collarLowY - 2}, 174 ${collarLowY + 12}
            C 198 ${collarLowY + 26}, 235 ${toeTopY - 18}, 250 ${toeTopY - 6}
            C 256 ${toeTopY}, 257 ${toeTopY + 9}, 250 ${toeTopY + 12}
            L 34 ${midTopY + 8}
            Z
          `}
          fill={`url(#upper-${uid})`}
          stroke={outlineColor}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Collar inner lining */}
        <path
          d={`
            M 48 ${heelTopY + 2}
            C 58 ${heelTopY + 3}, 69 ${collarLowY + 2}, 86 ${collarLowY + 5}
            C 98 ${collarLowY + 7}, 109 ${collarLowY - 4}, 118 ${collarLowY - 9}
            L 111 ${collarLowY + 5}
            C 94 ${collarLowY + 15}, 66 ${collarLowY + 14}, 47 ${heelTopY + 12}
            Z
          `}
          fill={isLightUpper ? '#CBD5E1' : 'rgba(15,23,42,0.34)'}
        />

        {/* Heel counter accent */}
        <path
          d={`
            M 34 ${midTopY + 2}
            C 32 ${midTopY - 14}, 37 ${heelTopY + 12}, 49 ${heelTopY + 10}
            C 56 ${heelTopY + 15}, 59 ${midTopY - 6}, 66 ${midTopY + 2}
            Z
          `}
          fill={accent}
          opacity="0.9"
        />

        {/* Breathable engineered mesh lines */}
        <g stroke={meshLineColor} strokeWidth="1.1" strokeLinecap="round">
          <path d={`M 134 ${collarLowY + 11} Q 158 ${collarLowY + 20} 184 ${toeTopY - 1}`} fill="none" />
          <path d={`M 122 ${collarLowY + 18} Q 152 ${collarLowY + 28} 196 ${toeTopY + 4}`} fill="none" />
          <path d={`M 106 ${midTopY - 8} Q 150 ${midTopY - 4} 214 ${toeTopY + 6}`} fill="none" />
        </g>

        {/* Speed lacing cage */}
        <g stroke={isLightUpper ? 'rgba(15,23,42,0.35)' : 'rgba(255,255,255,0.68)'} strokeWidth="2" strokeLinecap="round">
          <line x1="128" y1={collarLowY - 10} x2="136" y2={collarLowY - 4} />
          <line x1="140" y1={collarLowY - 4} x2="148" y2={collarLowY + 2} />
          <line x1="152" y1={collarLowY + 3} x2="160" y2={collarLowY + 9} />
          <line x1="164" y1={collarLowY + 10} x2="172" y2={collarLowY + 15} />
        </g>

        {/* Dynamic side brand stripe / chevron */}
        <path
          d={`
            M 102 ${midTopY - 4}
            C 122 ${midTopY - 12}, 150 ${collarLowY + 22}, 186 ${toeTopY + 1}
            C 164 ${toeTopY - 6}, 136 ${midTopY - 22}, 110 ${midTopY - 14}
            Z
          `}
          fill={accent}
        />

        {/* Midsole sculpted foam */}
        <path
          d={`
            M 25 ${midTopY + 6}
            C 26 ${midTopY - 2}, 42 ${midTopY - 1}, 68 ${midTopY + 2}
            C 116 ${midTopY + 6}, 178 ${toeTopY + 1}, 232 ${toeTopY + 1}
            C 249 ${toeTopY + 1}, 260 ${toeTopY + 5}, 261 ${toeTopY + 12}
            C 256 ${toeBotY + 4}, 236 ${midBotY + 2}, 196 ${midBotY + 2}
            L 78 ${midBotY + 4}
            C 44 ${midBotY + 5}, 24 ${midBotY - 2}, 22 ${midTopY + 15}
            Z
          `}
          fill={`url(#mid-${uid})`}
          stroke={midsoleStroke}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Midsole bevel sculpture groove */}
        <path
          d={`M 32 ${midTopY + 14} C 74 ${midTopY + 17}, 152 ${midBotY - 11}, 248 ${toeBotY - 4}`}
          fill="none"
          stroke="rgba(15,23,42,0.08)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Carbon / Nylon Plate indicator line */}
        {isPlated && (
          <path
            d={`M 38 ${midTopY + 16} C 94 ${midBotY - 10}, 168 ${midBotY - 7}, 242 ${toeBotY - 4}`}
            fill="none"
            stroke={plateColor}
            strokeWidth={isCarbon ? '3.4' : '2.4'}
            strokeDasharray={isCarbon ? undefined : '8 4'}
            strokeLinecap="round"
            opacity="0.92"
          />
        )}

        {/* Outsole rubber */}
        <path
          d={`
            M 24 ${midBotY - 1}
            C 34 ${midBotY + 5}, 56 ${midBotY + 7}, 82 ${midBotY + 6}
            L 198 ${midBotY + 4}
            C 228 ${midBotY + 4}, 250 ${toeBotY + 4}, 259 ${toeTopY + 11}
            L 255 ${toeTopY + 15}
            C 244 ${toeBotY + 7}, 224 ${midBotY + 9}, 196 ${midBotY + 9}
            L 78 ${midBotY + 11}
            C 48 ${midBotY + 11}, 28 ${midBotY + 7}, 22 ${midBotY + 1}
            Z
          `}
          fill={outsole}
        />

        {/* Trail aggressive lugs */}
        {isTrail && (
          <g fill={outsole}>
            <polygon points="34,132 42,132 40,138 35,138" />
            <polygon points="52,134 62,134 60,140 53,140" />
            <polygon points="72,135 82,135 80,141 73,141" />
            <polygon points="94,134 104,134 102,140 95,140" />
            <polygon points="118,133 128,133 126,139 119,139" />
            <polygon points="142,132 152,132 150,138 143,138" />
            <polygon points="166,131 176,131 174,137 167,137" />
            <polygon points="190,130 200,130 198,136 191,136" />
            <polygon points="214,129 224,129 222,135 215,135" />
            <polygon points="236,125 245,123 243,130 237,130" />
          </g>
        )}

        {/* Micro brand badge at heel tab */}
        <text
          x="45"
          y={midTopY - 4}
          fill={accent === '#0F172A' || accent === '#111827' ? '#FFFFFF' : '#0F172A'}
          fontSize="6.5"
          fontWeight="800"
          textAnchor="middle"
          fontFamily="var(--font-display), sans-serif"
          opacity="0.85"
        >
          {getBrandStrokeInitial(shoe.brand)}
        </text>
      </svg>
    </div>
  );
}
