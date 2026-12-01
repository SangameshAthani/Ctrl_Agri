import type { SupportedCrop } from '@/types/crop';

export interface MaintenanceTask {
  id: string;
  title: string;
  simpleExplanation: string;
  reminderOffsetDays: number;
  category: 'observation' | 'irrigation' | 'field-hygiene';
}

export interface ReviewedStageSchedule {
  stageId: string;
  stageLabel: string;
  minDas: number;
  maxDas: number;
  tasks: readonly MaintenanceTask[];
}

export interface VersionedCropSchedule {
  crop: SupportedCrop;
  version: string;
  sourceName: string;
  reviewedAt: string;
  isDemoPlaceholder: boolean;
  stages: readonly ReviewedStageSchedule[];
}

export type ScheduleLookupResult =
  | {
      status: 'available';
      schedule: VersionedCropSchedule;
      currentStage: ReviewedStageSchedule;
    }
  | {
      status: 'missing';
      message: string;
      allowExpertReview: true;
    };

/**
 * Versioned schedule registry.
 * Qualitative observation, irrigation-check, and field-hygiene tasks only.
 * Zero fertilizer rates, pesticide instructions, safety intervals, or PHI values.
 * Cotton and extended stages intentionally return 'missing' until reviewed
 * agronomy content is added.
 */
const REVIEWED_SCHEDULE_REGISTRY: Partial<
  Record<SupportedCrop, VersionedCropSchedule>
> = {
  tomato: {
    crop: 'tomato',
    version: 'demo-schedule-v1.0',
    sourceName: 'Ctrl_Agri Demo Reference (Pending Official Agronomy Sign-Off)',
    reviewedAt: '2026-11-30',
    isDemoPlaceholder: true,
    stages: [
      {
        stageId: 'tomato-establishment',
        stageLabel: 'Establishment / Seedling',
        minDas: 0,
        maxDas: 20,
        tasks: [
          {
            id: 'tom-est-1',
            title: 'Check root-zone moisture',
            simpleExplanation:
              'Touch the soil 2–3 cm below the surface near the stem. Water gently if it feels dry.',
            reminderOffsetDays: 3,
            category: 'irrigation',
          },
          {
            id: 'tom-est-2',
            title: 'Inspect 5–6 young plants',
            simpleExplanation:
              'Look at leaves and stems on 5–6 plants across the plot for wilting or chewing damage.',
            reminderOffsetDays: 7,
            category: 'observation',
          },
        ],
      },
      {
        stageId: 'tomato-vegetative',
        stageLabel: 'Vegetative Growth',
        minDas: 21,
        maxDas: 45,
        tasks: [
          {
            id: 'tom-veg-1',
            title: 'Check stakes or plant supports',
            simpleExplanation:
              'Make sure stakes are firm and ties are loose enough not to cut the growing stem.',
            reminderOffsetDays: 24,
            category: 'field-hygiene',
          },
          {
            id: 'tom-veg-2',
            title: 'Inspect undersides of 5–6 leaves',
            simpleExplanation:
              'Turn over a few leaves in different rows to spot early curling, spots, or insects.',
            reminderOffsetDays: 28,
            category: 'observation',
          },
          {
            id: 'tom-veg-3',
            title: 'Check drip lines or irrigation furrows',
            simpleExplanation:
              'Walk the rows during watering to make sure water reaches all plants evenly.',
            reminderOffsetDays: 30,
            category: 'irrigation',
          },
        ],
      },
    ],
  },
  rice: {
    crop: 'rice',
    version: 'demo-schedule-v1.0',
    sourceName: 'Ctrl_Agri Demo Reference (Pending Official Agronomy Sign-Off)',
    reviewedAt: '2026-11-30',
    isDemoPlaceholder: true,
    stages: [
      {
        stageId: 'rice-seedling',
        stageLabel: 'Seedling / Establishment',
        minDas: 0,
        maxDas: 25,
        tasks: [
          {
            id: 'rice-seed-1',
            title: 'Check bunds and water depth',
            simpleExplanation:
              'Walk the field edges to spot leaks and keep shallow, even standing water.',
            reminderOffsetDays: 5,
            category: 'irrigation',
          },
          {
            id: 'rice-seed-2',
            title: 'Check seedling stand uniformity',
            simpleExplanation:
              'Inspect 5–6 spots in the plot to note any bare patches or early weeds.',
            reminderOffsetDays: 7,
            category: 'observation',
          },
        ],
      },
    ],
  },
};

export function lookupMaintenanceSchedule(
  crop: SupportedCrop,
  das: number,
  forceMissing = false,
): ScheduleLookupResult {
  if (forceMissing) {
    return {
      status: 'missing',
      message: 'Schedule not available for this crop/stage.',
      allowExpertReview: true,
    };
  }

  const schedule = REVIEWED_SCHEDULE_REGISTRY[crop];
  if (!schedule) {
    return {
      status: 'missing',
      message: 'Schedule not available for this crop/stage.',
      allowExpertReview: true,
    };
  }

  const stage = schedule.stages.find(
    (s) => das >= s.minDas && das <= s.maxDas,
  );
  if (!stage) {
    return {
      status: 'missing',
      message: 'Schedule not available for this crop/stage.',
      allowExpertReview: true,
    };
  }

  return {
    status: 'available',
    schedule,
    currentStage: stage,
  };
}
