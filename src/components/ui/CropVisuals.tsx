import type { SupportedCrop } from '@/types/crop';

/**
 * Lightweight, accessible SVG illustrations for supported crops (tomato, rice, cotton).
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
  className = 'h-11 w-11',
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
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
        </svg>
      </span>
    );
  }
  if (lower.includes('weed') || lower.includes('soil') || lower.includes('mulch')) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[#FEF3C7] text-[#78350F] ${className}`}
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22v-9" />
          <path d="M12 13c-4 0-7-3-7-7 4 0 7 3 7 7Z" />
          <path d="M12 13c4 0 7-3 7-7-4 0-7 3-7 7Z" />
          <path d="M4 22h16" />
        </svg>
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)] ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
      </svg>
    </span>
  );
}
