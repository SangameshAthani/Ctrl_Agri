'use client';

import { useState } from 'react';
import type { SupportedCrop } from '@/types/crop';

/**
 * Curated high-resolution agricultural photographic assets stored in /public/images/agri/
 */
export const AGRI_IMAGES = {
  heroFarmCanopy: '/images/agri/hero_farm_canopy.jpg',
  plantScannerLeaf: '/images/agri/plant_scanner_leaf.jpg',
  cropTomatoHarvest: '/images/agri/crop_tomato_harvest.jpg',
  cropPaddyField: '/images/agri/crop_paddy_field.jpg',
  cropCoffeeSpices: '/images/agri/crop_coffee_spices.jpg',
  farmerAvatarPortrait: '/images/agri/farmer_avatar_portrait.jpg',
} as const;

export function getCropPhotoUrl(crop: SupportedCrop | string): string {
  switch (crop) {
    case 'tomato':
    case 'chilli':
    case 'chilli-byadgi':
    case 'chilli-green':
    case 'chilli-birds-eye':
    case 'capsicum':
    case 'brinjal':
    case 'onion':
    case 'garlic':
    case 'potato':
    case 'sweet-potato':
    case 'pea':
      return AGRI_IMAGES.cropTomatoHarvest;
    case 'rice':
    case 'wheat':
    case 'jowar':
    case 'ragi':
    case 'maize':
    case 'sweet-corn':
    case 'sugarcane':
    case 'groundnut':
    case 'soybean':
    case 'tur-dal':
      return AGRI_IMAGES.cropPaddyField;
    case 'coffee':
    case 'black-pepper':
    case 'cardamom':
    case 'arecanut':
    case 'coconut':
    case 'turmeric':
    case 'ginger':
      return AGRI_IMAGES.cropCoffeeSpices;
    default:
      return AGRI_IMAGES.plantScannerLeaf;
  }
}

/**
 * Lightweight, accessible SVG illustrations for supported crops (tomato, rice, cotton, etc.).
 */
export function CropIllustration({
  crop,
  className = 'h-14 w-14',
}: {
  crop: SupportedCrop | string;
  className?: string;
}) {
  switch (crop) {
    case 'tomato':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          className={className}
          fill="none"
        >
          <rect width="64" height="64" rx="16" fill="#FEF2F2" />
          <path
            d="M32 16c-1-4-4-6-7-6 1 3 3 5 7 6Zm0 0c2-4 5-6 8-6-1 3-3 5-8 6Z"
            fill="#1B5E20"
          />
          <path
            d="M32 15v5"
            stroke="#1B5E20"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle
            cx="32"
            cy="35"
            r="15"
            fill="#DC2626"
            stroke="#991B1B"
            strokeWidth="2"
          />
          <path
            d="M24 27c2-2 5-3 7-3"
            stroke="#FCA5A5"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M24 21l8 3 8-3-4 4-4-1-4 1-4-4Z"
            fill="#2E7D32"
          />
        </svg>
      );
    case 'rice':
    case 'wheat':
    case 'jowar':
    case 'ragi':
    case 'maize':
    case 'sweet-corn':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          className={className}
          fill="none"
        >
          <rect width="64" height="64" rx="16" fill="#FEF9C3" />
          <path
            d="M24 50c0-14 4-26 12-36M38 50c0-11 2-20 8-28"
            stroke="#1B5E20"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <ellipse cx="34" cy="18" rx="3" ry="5" transform="rotate(-20 34 18)" fill="#D97706" />
          <ellipse cx="30" cy="24" rx="3" ry="5" transform="rotate(-35 30 24)" fill="#F59E0B" />
          <ellipse cx="37" cy="25" rx="3" ry="5" transform="rotate(15 37 25)" fill="#D97706" />
          <ellipse cx="27" cy="31" rx="3" ry="5" transform="rotate(-40 27 31)" fill="#F59E0B" />
          <ellipse cx="44" cy="25" rx="2.8" ry="4.5" transform="rotate(20 44 25)" fill="#D97706" />
          <ellipse cx="42" cy="32" rx="2.8" ry="4.5" transform="rotate(25 42 32)" fill="#F59E0B" />
          <path
            d="M16 50h32"
            stroke="#1B5E20"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'cotton':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          className={className}
          fill="none"
        >
          <rect width="64" height="64" rx="16" fill="#E8F5E9" />
          <path
            d="M32 50V36"
            stroke="#1B5E20"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M20 35l12 7 12-7-6 10-6-2-6 2-6-10Z"
            fill="#2E7D32"
          />
          <circle cx="24" cy="29" r="7" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2" />
          <circle cx="40" cy="29" r="7" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2" />
          <circle cx="32" cy="21" r="8" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2" />
          <circle cx="32" cy="31" r="7" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2" />
        </svg>
      );
    case 'chilli':
    case 'chilli-byadgi':
    case 'chilli-green':
    case 'chilli-birds-eye':
    case 'capsicum':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          className={className}
          fill="none"
        >
          <rect width="64" height="64" rx="16" fill="#FFF1F2" />
          <path
            d="M38 16c2-3 5-4 7-3"
            stroke="#15803D"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M36 18c6 3 8 11 4 20-4 8-12 13-19 12 3-3 6-8 8-14 2-7 2-14 7-18Z"
            fill={crop === 'chilli-green' ? '#16A34A' : '#E11D48'}
            stroke={crop === 'chilli-green' ? '#166534' : '#9F1239'}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'coffee':
    case 'black-pepper':
    case 'cardamom':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          className={className}
          fill="none"
        >
          <rect width="64" height="64" rx="16" fill="#FEF3C7" />
          <path d="M18 46c8-10 18-18 28-26" stroke="#166534" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="28" cy="34" r="5.5" fill="#B91C1C" stroke="#7F1D1D" strokeWidth="1.8" />
          <circle cx="36" cy="27" r="5.5" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.8" />
          <circle cx="35" cy="37" r="5" fill="#15803D" />
          <path d="M22 24c0-6 6-10 13-9-1 6-6 10-13 9Z" fill="#22C55E" />
        </svg>
      );
    case 'coconut':
    case 'arecanut':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          className={className}
          fill="none"
        >
          <rect width="64" height="64" rx="16" fill="#ECFDF5" />
          <path d="M30 50c1-12 2-20 4-28" stroke="#78350F" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M34 22c-8-4-16-2-20 4 6-1 13 0 20-4Z" fill="#15803D" />
          <path d="M34 22c8-4 16-2 20 4-6-1-13 0-20-4Z" fill="#16A34A" />
          <path d="M34 20c-5-7-12-8-17-5 6 1 12 2 17 5Z" fill="#22C55E" />
          <path d="M34 20c5-7 12-8 17-5-6 1-12 2-17 5Z" fill="#22C55E" />
          <circle cx="31" cy="26" r="3.2" fill="#D97706" />
          <circle cx="36" cy="26" r="3.2" fill="#B45309" />
        </svg>
      );
    case 'mango':
    case 'grapes':
    case 'pomegranate':
    case 'banana':
    case 'brinjal':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          className={className}
          fill="none"
        >
          <rect width="64" height="64" rx="16" fill="#FFFBEB" />
          <path d="M32 15v5" stroke="#166534" strokeWidth="2.8" strokeLinecap="round" />
          <path
            d="M32 20c9 0 14 7 12 16-2 8-8 13-14 13-5 0-10-5-10-13 0-9 5-16 12-16Z"
            fill={crop === 'brinjal' || crop === 'grapes' ? '#7E22CE' : crop === 'pomegranate' ? '#E11D48' : '#F59E0B'}
            stroke="#78350F"
            strokeWidth="1.8"
          />
          <path d="M33 17c4-3 9-3 12 0-3 3-8 3-12 0Z" fill="#16A34A" />
        </svg>
      );
    case 'rose':
    case 'jasmine':
    case 'chrysanthemum':
    case 'marigold':
    case 'gerbera':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          className={className}
          fill="none"
        >
          <rect width="64" height="64" rx="16" fill="#FDF2F8" />
          <circle cx="32" cy="24" r="6" fill={crop === 'jasmine' ? '#FFFFFF' : crop === 'marigold' || crop === 'chrysanthemum' ? '#F59E0B' : '#F43F5E'} stroke="#BE123C" strokeWidth="1.5" />
          <circle cx="24" cy="30" r="6" fill={crop === 'jasmine' ? '#FFFFFF' : crop === 'marigold' || crop === 'chrysanthemum' ? '#F59E0B' : '#F43F5E'} stroke="#BE123C" strokeWidth="1.5" />
          <circle cx="40" cy="30" r="6" fill={crop === 'jasmine' ? '#FFFFFF' : crop === 'marigold' || crop === 'chrysanthemum' ? '#F59E0B' : '#F43F5E'} stroke="#BE123C" strokeWidth="1.5" />
          <circle cx="27" cy="39" r="6" fill={crop === 'jasmine' ? '#FFFFFF' : crop === 'marigold' || crop === 'chrysanthemum' ? '#F59E0B' : '#F43F5E'} stroke="#BE123C" strokeWidth="1.5" />
          <circle cx="37" cy="39" r="6" fill={crop === 'jasmine' ? '#FFFFFF' : crop === 'marigold' || crop === 'chrysanthemum' ? '#F59E0B' : '#F43F5E'} stroke="#BE123C" strokeWidth="1.5" />
          <circle cx="32" cy="32" r="5" fill="#FACC15" />
        </svg>
      );
    case 'onion':
    case 'garlic':
    case 'potato':
    case 'sweet-potato':
    case 'turmeric':
    case 'ginger':
    case 'groundnut':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          className={className}
          fill="none"
        >
          <rect width="64" height="64" rx="16" fill="#FEF3C7" />
          <path d="M32 14v8M28 16l4 6M36 16l-4 6" stroke="#15803D" strokeWidth="2.5" strokeLinecap="round" />
          <path
            d="M32 22c8 4 13 10 13 17 0 6-6 11-13 11s-13-5-13-11c0-7 5-13 13-17Z"
            fill={crop === 'onion' || crop === 'sweet-potato' ? '#C026D3' : crop === 'garlic' ? '#F8FAFC' : '#D97706'}
            stroke="#78350F"
            strokeWidth="2"
          />
        </svg>
      );
    default:
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          className={className}
          fill="none"
        >
          <rect width="64" height="64" rx="16" fill="#E8F5E9" />
          <path
            d="M32 48V24"
            stroke="#1B5E20"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M32 28c0-8 6-14 15-14-1 9-7 14-15 14Z"
            fill="#2E7D32"
          />
          <path
            d="M32 34c0-7-5-12-13-12 1 8 6 12 13 12Z"
            fill="#4CAF50"
          />
        </svg>
      );
  }
}

/**
 * High-resolution crop photograph thumbnail with graceful SVG fallback (Zero-Broken-Image Policy).
 */
export function CropPhotoThumb({
  crop,
  alt,
  className = 'h-16 w-16 rounded-[var(--radius-md)]',
}: {
  crop: SupportedCrop | string;
  alt?: string;
  className?: string;
}) {
  const [hasError, setHasError] = useState(false);
  const photoUrl = getCropPhotoUrl(crop);

  if (hasError) {
    return <CropIllustration crop={crop} className={className} />;
  }

  return (
    <div
      className={`relative overflow-hidden border border-[var(--color-border)] bg-[var(--color-leaf-50)] shrink-0 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photoUrl}
        alt={alt ?? `${String(crop)} crop photograph`}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className="h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute bottom-1 right-1 rounded-md bg-white/90 p-0.5 shadow-xs">
        <CropIllustration crop={crop} className="h-5 w-5" />
      </div>
    </div>
  );
}

/**
 * Circular SVG progress ring for visual percentage, DAS stage progress, or 6-sample field progress.
 */
export function CircularProgressRing({
  value,
  max = 100,
  size = 64,
  strokeWidth = 6,
  label,
  sublabel,
  tone = 'green',
}: {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  tone?: 'green' | 'amber' | 'red' | 'blue';
}) {
  const safeMax = Math.max(1, max);
  const clamped = Math.max(0, Math.min(safeMax, value));
  const pct = clamped / safeMax;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct);

  const strokeColor =
    tone === 'amber'
      ? '#D97706'
      : tone === 'red'
        ? '#DC2626'
        : tone === 'blue'
          ? '#1E40AF'
          : '#1B5E20';

  const trackColor =
    tone === 'amber'
      ? '#FEF3C7'
      : tone === 'red'
        ? '#FEE2E2'
        : tone === 'blue'
          ? '#DBEAFE'
          : '#E8F5E9';

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center tabular-nums"
      style={{ width: size, height: size }}
    >
      <svg
        aria-hidden="true"
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-300"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span className="text-xs font-extrabold text-[var(--color-ink)]">
          {label ?? `${Math.round(pct * 100)}%`}
        </span>
        {sublabel && (
          <span className="mt-0.5 text-[10px] font-semibold text-[var(--color-ink-muted)]">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}

export type AgriFeatureIconName =
  | 'scan-plant'
  | 'my-crops'
  | 'field-visit'
  | 'weather'
  | 'crop-health'
  | 'crop-history'
  | 'camera'
  | 'upload'
  | 'temperature'
  | 'rain'
  | 'humidity'
  | 'wind'
  | 'water'
  | 'fertilizer'
  | 'check'
  | 'warning'
  | 'retry'
  | 'farm'
  | 'bell'
  | 'sprout'
  | 'crop'
  | 'shield'
  | 'profile'
  | 'location'
  | 'info';

/**
 * Large, high-contrast agricultural feature & weather icons designed for low-literacy visual clarity.
 */
export function AgriFeatureIcon({
  name,
  type,
  className = 'h-7 w-7',
}: {
  name?: AgriFeatureIconName;
  type?: AgriFeatureIconName;
  className?: string;
}) {
  const iconName = name || type || 'sprout';
  switch (iconName) {
    case 'scan-plant':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 7V5a2 2 0 0 1 2-2h2" />
          <path d="M17 3h2a2 2 0 0 1 2 2v2" />
          <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
          <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
          <path d="M11 17a5 5 0 0 1-1-9.9C14 6.3 15.5 5.8 17 4c1 1.5 1.8 3.3 1.8 6 0 4-3.5 7-7.8 7Z" />
          <path d="M6 18c0-2 1.5-4 4-4.5" />
        </svg>
      );
    case 'my-crops':
    case 'sprout':
    case 'crop':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22v-9" />
          <path d="M12 13c-4.5 0-8-3.5-8-8 4.5 0 8 3.5 8 8Z" />
          <path d="M12 15c4.5 0 8-3.5 8-8-4.5 0-8 3.5-8 8Z" />
          <path d="M5 22h14" />
        </svg>
      );
    case 'shield':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'profile':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="8" r="4" />
          <path d="M20 21a8 8 0 0 0-16 0" />
        </svg>
      );
    case 'location':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      );
    case 'info':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </svg>
      );
    case 'field-visit':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
          <path d="m5.5 6.5 1.5 1.5 2.5-2.5" />
          <path d="m16.5 6.5 1.5 1.5 2.5-2.5" />
        </svg>
      );
    case 'weather':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2v2" />
          <path d="m4.93 4.93 1.41 1.41" />
          <path d="M20 12h2" />
          <path d="m19.07 4.93-1.41 1.41" />
          <path d="M15.947 12.65a4 4 0 0 0-5.925-4.128" />
          <path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z" />
        </svg>
      );
    case 'crop-health':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'crop-history':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case 'camera':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
          <circle cx="12" cy="13" r="3.5" />
        </svg>
      );
    case 'upload':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
          <circle cx="9" cy="9" r="2" />
          <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
        </svg>
      );
    case 'temperature':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z" />
        </svg>
      );
    case 'rain':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
          <path d="M16 14v6" />
          <path d="M8 14v6" />
          <path d="M12 16v6" />
        </svg>
      );
    case 'humidity':
    case 'water':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
        </svg>
      );
    case 'wind':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2" />
          <path d="M9.6 4.6A2 2 0 1 1 11 8H2" />
          <path d="M12.6 19.4A2 2 0 1 0 14 16H2" />
        </svg>
      );
    case 'fertilizer':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 3h12l2 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8l2-5Z" />
          <path d="M12 16v-5" />
          <path d="M12 12c-2 0-3.5-1.5-3.5-3.5 2 0 3.5 1.5 3.5 3.5Z" />
          <path d="M12 13c2 0 3.5-1.5 3.5-3.5-2 0-3.5 1.5-3.5 3.5Z" />
        </svg>
      );
    case 'check':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      );
    case 'warning':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </svg>
      );
    case 'retry':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
          <path d="M16 16h5v5" />
        </svg>
      );
    case 'farm':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      );
    case 'bell':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
      );
  }
}

export interface PhotoAngleGuideInfo {
  title: string;
  hint: string;
  angleType: 'top-leaf' | 'under-leaf' | 'whole-plant' | 'spot-closeup' | 'other-plant' | 'extra';
}

export function getPhotoAngleGuide(slot: number): PhotoAngleGuideInfo {
  switch (slot) {
    case 1:
      return {
        title: '1. Top of leaf',
        hint: 'Hold camera above a sunlit leaf.',
        angleType: 'top-leaf',
      };
    case 2:
      return {
        title: '2. Under the leaf',
        hint: 'Turn a leaf gently to show the underside.',
        angleType: 'under-leaf',
      };
    case 3:
      return {
        title: '3. Whole plant',
        hint: 'Step back to show the full plant.',
        angleType: 'whole-plant',
      };
    case 4:
      return {
        title: '4. Spots or stem',
        hint: 'Close-up of any spots, curls, or stem.',
        angleType: 'spot-closeup',
      };
    case 5:
      return {
        title: '5. Another plant',
        hint: 'Walk a few steps and check another plant.',
        angleType: 'other-plant',
      };
    default:
      return {
        title: '6. Extra photo (Optional)',
        hint: 'Add one more leaf or field view if helpful.',
        angleType: 'extra',
      };
  }
}

export function PhotoAngleDiagram({
  slot,
  className = 'h-16 w-16',
}: {
  slot: number;
  className?: string;
}) {
  const { angleType } = getPhotoAngleGuide(slot);

  switch (angleType) {
    case 'top-leaf':
      return (
        <svg aria-hidden="true" viewBox="0 0 64 64" className={className} fill="none">
          <rect width="64" height="64" rx="14" fill="#E8F5E9" />
          <path
            d="M16 44C18 26 30 16 48 16c0 18-10 28-28 28h-4Z"
            fill="#4CAF50"
            fillOpacity="0.25"
            stroke="#1B5E20"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M16 44 42 22" stroke="#1B5E20" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="48" cy="14" r="4" fill="#F59E0B" />
        </svg>
      );
    case 'under-leaf':
      return (
        <svg aria-hidden="true" viewBox="0 0 64 64" className={className} fill="none">
          <rect width="64" height="64" rx="14" fill="#E8F5E9" />
          <path
            d="M16 38c6-12 20-16 32-10-6 12-20 16-32 10Z"
            fill="#81C784"
            fillOpacity="0.35"
            stroke="#1B5E20"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M22 46c4 4 12 4 16 0" stroke="#1B5E20" strokeWidth="2.5" strokeLinecap="round" />
          <path d="m35 43 4 3-3 4" stroke="#1B5E20" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'whole-plant':
      return (
        <svg aria-hidden="true" viewBox="0 0 64 64" className={className} fill="none">
          <rect width="64" height="64" rx="14" fill="#E8F5E9" />
          <path d="M32 50V20" stroke="#1B5E20" strokeWidth="3" strokeLinecap="round" />
          <path d="M32 30c-9 0-14-5-14-11 7 0 14 4 14 11Z" fill="#4CAF50" fillOpacity="0.3" stroke="#1B5E20" strokeWidth="2.2" />
          <path d="M32 36c9 0 14-5 14-11-7 0-14 4-14 11Z" fill="#4CAF50" fillOpacity="0.3" stroke="#1B5E20" strokeWidth="2.2" />
          <path d="M18 50h28" stroke="#1B5E20" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'spot-closeup':
      return (
        <svg aria-hidden="true" viewBox="0 0 64 64" className={className} fill="none">
          <rect width="64" height="64" rx="14" fill="#FEF3C7" />
          <path
            d="M16 44C18 26 30 16 46 18c-2 16-12 26-30 26Z"
            fill="#4CAF50"
            fillOpacity="0.22"
            stroke="#1B5E20"
            strokeWidth="2.5"
          />
          <circle cx="31" cy="30" r="3" fill="#B45309" />
          <circle cx="37" cy="25" r="2" fill="#B45309" />
          <circle cx="33" cy="29" r="10" stroke="#1B5E20" strokeWidth="2" strokeDasharray="3 2" />
        </svg>
      );
    default:
      return (
        <svg aria-hidden="true" viewBox="0 0 64 64" className={className} fill="none">
          <rect width="64" height="64" rx="14" fill="#E8F5E9" />
          <path d="M22 48V28M42 48V24" stroke="#1B5E20" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="22" cy="24" r="6" fill="#4CAF50" fillOpacity="0.3" stroke="#1B5E20" strokeWidth="2.2" />
          <circle cx="42" cy="20" r="6" fill="#4CAF50" fillOpacity="0.3" stroke="#1B5E20" strokeWidth="2.2" />
          <path d="M14 48h36" stroke="#1B5E20" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
  }
}

export function TaskCategoryIcon({
  title,
  className = 'h-12 w-12',
}: {
  title: string;
  className?: string;
}) {
  const lower = title.toLowerCase();
  if (lower.includes('water') || lower.includes('irrigat') || lower.includes('drain')) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[#EFF6FF] text-[#1E40AF] ${className}`}
      >
        <AgriFeatureIcon name="water" className="h-6 w-6" />
      </span>
    );
  }
  if (lower.includes('weed') || lower.includes('soil') || lower.includes('mulch') || lower.includes('npk') || lower.includes('fertiliz')) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[#FEF3C7] text-[#78350F] ${className}`}
      >
        <AgriFeatureIcon name="fertilizer" className="h-6 w-6" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)] ${className}`}
    >
      <AgriFeatureIcon name="sprout" className="h-6 w-6" />
    </span>
  );
}
