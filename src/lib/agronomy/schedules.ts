import type { SupportedCrop } from '@/types/crop';
import { addDaysIsoDate, getTodayIsoDate } from './das';

export interface GrowthStageWindow {
  id: string;
  label: string;
  minDas: number;
  maxDas: number;
  summary: string;
  checklist: readonly string[];
}

export interface CropScheduleReference {
  crop: SupportedCrop;
  isDemoReference: true;
  sourceLabel: string;
  stages: readonly GrowthStageWindow[];
}

/**
 * Clearly labelled demo reference schedules.
 * Qualitative observations and field-hygiene checks only — no invented
 * fertilizer quantities or chemical dosages.
 */
const DEMO_SCHEDULES: Record<SupportedCrop, CropScheduleReference> = {
  tomato: {
    crop: 'tomato',
    isDemoReference: true,
    sourceLabel: 'Demo reference schedule (not yet agronomy-validated)',
    stages: [
      {
        id: 'establishment',
        label: 'Establishment / Seedling',
        minDas: 0,
        maxDas: 20,
        summary: 'Root establishment and early leaf development.',
        checklist: [
          'Check top soil moisture gently near plant base',
          'Inspect 5–6 young plants for wilting or stem damage',
          'Clear weeds around beds without disturbing shallow roots',
        ],
      },
      {
        id: 'vegetative',
        label: 'Vegetative Growth',
        minDas: 21,
        maxDas: 45,
        summary: 'Branching and canopy expansion.',
        checklist: [
          'Check support stakes or trellising ties if used',
          'Inspect undersides of 5–6 leaves for spots or pests',
          'Ensure irrigation channels or drip lines flow evenly',
        ],
      },
      {
        id: 'flowering',
        label: 'Flowering & Fruit Set',
        minDas: 46,
        maxDas: 75,
        summary: 'Blossom opening and early fruit formation.',
        checklist: [
          'Avoid water stress during flowering',
          'Scout 5–6 plants for flower drop or leaf curling',
          'Keep field edges clear of standing water',
        ],
      },
      {
        id: 'fruiting-harvest',
        label: 'Fruit Development & Harvest',
        minDas: 76,
        maxDas: 130,
        summary: 'Fruit sizing, ripening, and picking.',
        checklist: [
          'Inspect ripening fruit for cracking or rot',
          'Remove heavily damaged fruit from plot edges',
          'Record weekly scouting photos before next pick',
        ],
      },
    ],
  },
  rice: {
    crop: 'rice',
    isDemoReference: true,
    sourceLabel: 'Demo reference schedule (not yet agronomy-validated)',
    stages: [
      {
        id: 'seedling',
        label: 'Seedling / Establishment',
        minDas: 0,
        maxDas: 25,
        summary: 'Rooting after sowing or transplanting.',
        checklist: [
          'Check bunds for leaks or uneven water depth',
          'Inspect 5–6 seedlings for uniform stand and color',
          'Note any gaps or early weed pressure',
        ],
      },
      {
        id: 'tillering',
        label: 'Tillering',
        minDas: 26,
        maxDas: 60,
        summary: 'Active tiller formation and canopy cover.',
        checklist: [
          'Inspect 5–6 hills for leaf folding or yellowing',
          'Check water level consistency across plot',
          'Record weekly sample photos for comparison',
        ],
      },
      {
        id: 'panicle-flowering',
        label: 'Panicle Initiation & Flowering',
        minDas: 61,
        maxDas: 95,
        summary: 'Booting, heading, and flowering.',
        checklist: [
          'Maintain steady moisture without sudden drying',
          'Scout 5–6 panicles/flag leaves for spots',
          'Check drainage outlets before heavy rain',
        ],
      },
      {
        id: 'grain-maturity',
        label: 'Grain Fill & Maturity',
        minDas: 96,
        maxDas: 150,
        summary: 'Grain hardening and harvest readiness.',
        checklist: [
          'Check grain color and lodging in sample spots',
          'Plan drainage ahead of harvest window',
          'Complete final weekly scouting summary',
        ],
      },
    ],
  },
  cotton: {
    crop: 'cotton',
    isDemoReference: true,
    sourceLabel: 'Demo reference schedule (not yet agronomy-validated)',
    stages: [
      {
        id: 'emergence',
        label: 'Emergence & Seedling',
        minDas: 0,
        maxDas: 25,
        summary: 'Early leaf emergence and root anchoring.',
        checklist: [
          'Check row emergence uniformity across 5–6 spots',
          'Inspect young leaves for sucking-pest curling',
          'Keep inter-row soil free of competing weeds',
        ],
      },
      {
        id: 'squaring',
        label: 'Vegetative & Squaring',
        minDas: 26,
        maxDas: 65,
        summary: 'Branching and floral bud (square) formation.',
        checklist: [
          'Scout 5–6 plants for square shedding or leaf spots',
          'Check soil moisture before irrigation cycle',
          'Record weekly leaf samples for trend tracking',
        ],
      },
      {
        id: 'flowering-boll',
        label: 'Flowering & Boll Development',
        minDas: 66,
        maxDas: 120,
        summary: 'Bloom and green boll expansion.',
        checklist: [
          'Inspect 5–6 bolls and upper canopy leaves',
          'Ensure drainage after heavy rain to avoid waterlogging',
          'Flag any unusual wilting for expert review',
        ],
      },
      {
        id: 'boll-opening',
        label: 'Boll Opening & Picking',
        minDas: 121,
        maxDas: 185,
        summary: 'Boll maturation and staged picking.',
        checklist: [
          'Check open bolls for moisture or staining',
          'Keep picked lint dry and clean',
          'Review full-season crop history notes',
        ],
      },
    ],
  },
};

export interface StageEstimateResult {
  isEstimate: true;
  stageLabel: string;
  summary: string;
  checklist: readonly string[];
  sourceLabel: string;
  beyondScheduleRange: boolean;
}

export function getCropScheduleReference(
  crop: SupportedCrop,
): CropScheduleReference {
  return DEMO_SCHEDULES[crop];
}

export function estimateGrowthStage(
  crop: SupportedCrop,
  das: number,
): StageEstimateResult {
  const schedule = DEMO_SCHEDULES[crop];
  const matched = schedule.stages.find(
    (stage) => das >= stage.minDas && das <= stage.maxDas,
  );

  if (matched) {
    return {
      isEstimate: true,
      stageLabel: matched.label,
      summary: matched.summary,
      checklist: matched.checklist,
      sourceLabel: schedule.sourceLabel,
      beyondScheduleRange: false,
    };
  }

  const lastStage = schedule.stages[schedule.stages.length - 1];
  return {
    isEstimate: true,
    stageLabel: `${lastStage.label} (Extended DAS)`,
    summary:
      'Crop age is beyond the typical demo schedule window; verify maturity in the field.',
    checklist: lastStage.checklist,
    sourceLabel: schedule.sourceLabel,
    beyondScheduleRange: true,
  };
}

export function getNextScheduledScoutingDate(
  sowingDate: string,
  lastReportDate?: string | null,
  referenceDate: string = getTodayIsoDate(),
): string | null {
  if (lastReportDate) {
    return addDaysIsoDate(lastReportDate, 7);
  }
  const sevenDaysAfterSowing = addDaysIsoDate(sowingDate, 7);
  if (!sevenDaysAfterSowing) return null;
  return sevenDaysAfterSowing >= referenceDate
    ? sevenDaysAfterSowing
    : addDaysIsoDate(referenceDate, 1);
}
