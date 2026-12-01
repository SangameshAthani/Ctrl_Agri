import { addDaysIsoDate, getTodayIsoDate } from '@/lib/agronomy/das';
import type { TaskReminderState } from '@/lib/agronomy/reminders';
import type { ScoutingVisitRecord } from '@/lib/agronomy/scouting';
import type {
  CropCycleRecord,
  FarmerProfile,
  FarmRecord,
} from '@/lib/schemas/onboarding';

const STORAGE_KEY = 'ctrl_agri_demo_workspace_v1';

export interface WeeklyScoutingReportSummary {
  id: string;
  cycleId: string;
  visitDate: string;
  samplesCount: number;
  summary: string;
  trendLabel: 'Stable (Demo)' | 'Watch Closely (Demo)' | 'First Visit';
  isDemoData: true;
}

export interface OnboardingDraft {
  step: 1 | 2 | 3;
  profile?: {
    name?: string;
    contactType?: 'phone' | 'email';
    contactValue?: string;
    village?: string;
    district?: string;
    state?: string;
    preferredLanguage?: string;
    coordinates?: FarmerProfile['coordinates'];
  };
  farm?: {
    name?: string;
    area?: string;
    areaUnit?: 'acres' | 'guntas' | 'hectares';
  };
  cycle?: {
    crop?: 'tomato' | 'rice' | 'cotton';
    variety?: string;
    sowingDate?: string;
    soilType?: string;
    irrigationMethod?: string;
  };
  savedAt: string;
}

export interface DemoWorkspaceState {
  profile: FarmerProfile | null;
  farms: FarmRecord[];
  cropCycles: CropCycleRecord[];
  weeklyReports: WeeklyScoutingReportSummary[];
  scoutingVisits: ScoutingVisitRecord[];
  taskReminders: TaskReminderState[];
  checklistDoneKeys: string[];
  onboardingDraft: OnboardingDraft | null;
  onboardingCompleted: boolean;
  isDemoSample?: boolean;
}

export const EMPTY_DEMO_STATE: DemoWorkspaceState = {
  profile: null,
  farms: [],
  cropCycles: [],
  weeklyReports: [],
  scoutingVisits: [],
  taskReminders: [],
  checklistDoneKeys: [],
  onboardingDraft: null,
  onboardingCompleted: false,
  isDemoSample: false,
};

export type StoreResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export function createDemoId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}`;
}

export function createRealisticDemoWorkspace(
  includePreviousReport = true,
): DemoWorkspaceState {
  const today = getTodayIsoDate();
  const sowingDate = addDaysIsoDate(today, -28) ?? '2026-11-02';
  const lastVisitDate = addDaysIsoDate(today, -7) ?? '2026-11-23';

  return {
    profile: {
      name: 'Demo Farmer (Asha Devi)',
      contactType: 'phone',
      contactValue: '+91 98765 00000',
      village: 'Demo Village',
      district: 'Nashik',
      state: 'Maharashtra',
      preferredLanguage: 'en',
    },
    farms: [
      {
        id: 'demo-farm-1',
        name: 'Demo North Plot',
        area: 1.5,
        areaUnit: 'acres',
      },
    ],
    cropCycles: [
      {
        id: 'demo-cycle-tomato-1',
        farmId: 'demo-farm-1',
        crop: 'tomato',
        variety: 'Arka Rakshak (Demo)',
        sowingDate,
        soilType: 'loamy',
        irrigationMethod: 'drip',
      },
    ],
    weeklyReports: includePreviousReport
      ? [
          {
            id: 'demo-report-1',
            cycleId: 'demo-cycle-tomato-1',
            visitDate: lastVisitDate,
            samplesCount: 6,
            summary:
              'Demo summary: 6 leaf samples recorded; AI analysis not connected.',
            trendLabel: 'First Visit',
            isDemoData: true,
          },
        ]
      : [],
    scoutingVisits: includePreviousReport
      ? [
          {
            id: 'demo-visit-1',
            cycleId: 'demo-cycle-tomato-1',
            visitDate: lastVisitDate,
            visitNotes: 'Demo baseline visit along North Plot drip rows.',
            samples: [1, 2, 3, 4, 5, 6].map((slot) => ({
              slot,
              status: 'ready' as const,
              fileName: `demo-leaf-${slot}.jpg`,
              mimeType: 'image/jpeg',
              width: 1200,
              height: 900,
              qualityNote: 'Good resolution (1200×900px) — Demo sample.',
              fieldZone: slot <= 3 ? 'North Edge' : 'Center Row',
            })),
            validSampleCount: 6,
            analysisStatus: 'not-connected',
            createdAt: `${lastVisitDate}T09:00:00.000Z`,
          },
        ]
      : [],
    taskReminders: [],
    checklistDoneKeys: [],
    onboardingDraft: null,
    onboardingCompleted: true,
    isDemoSample: true,
  };
}

export function loadDemoState(): StoreResult<DemoWorkspaceState> {
  if (typeof window === 'undefined') {
    return { ok: true, data: EMPTY_DEMO_STATE };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ok: true, data: EMPTY_DEMO_STATE };
    }
    const parsed = JSON.parse(raw) as Partial<DemoWorkspaceState>;
    return {
      ok: true,
      data: {
        profile: parsed.profile ?? null,
        farms: Array.isArray(parsed.farms) ? parsed.farms : [],
        cropCycles: Array.isArray(parsed.cropCycles) ? parsed.cropCycles : [],
        weeklyReports: Array.isArray(parsed.weeklyReports)
          ? parsed.weeklyReports
          : [],
        scoutingVisits: Array.isArray(parsed.scoutingVisits)
          ? parsed.scoutingVisits
          : [],
        taskReminders: Array.isArray(parsed.taskReminders)
          ? parsed.taskReminders
          : [],
        checklistDoneKeys: Array.isArray(parsed.checklistDoneKeys)
          ? parsed.checklistDoneKeys
          : [],
        onboardingDraft: parsed.onboardingDraft ?? null,
        onboardingCompleted: Boolean(parsed.onboardingCompleted),
        isDemoSample: Boolean(parsed.isDemoSample),
      },
    };
  } catch {
    return {
      ok: false,
      error:
        'Could not read your saved browser draft. Local storage may be blocked or corrupted.',
    };
  }
}

export function saveDemoState(
  state: DemoWorkspaceState,
): StoreResult<DemoWorkspaceState> {
  if (typeof window === 'undefined') {
    return { ok: false, error: 'Browser storage is unavailable on the server.' };
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true, data: state };
  } catch {
    return {
      ok: false,
      error:
        'Could not save to browser storage. Please check storage permissions or available space and try again.',
    };
  }
}

export function clearDemoState(): StoreResult<DemoWorkspaceState> {
  if (typeof window === 'undefined') {
    return { ok: true, data: EMPTY_DEMO_STATE };
  }
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem('ctrl_agri_scouting_draft_v1');
    window.localStorage.removeItem('ctrl_agri_scouting_sync_queue_v1');
    return { ok: true, data: EMPTY_DEMO_STATE };
  } catch {
    return {
      ok: false,
      error: 'Could not clear browser storage.',
    };
  }
}
