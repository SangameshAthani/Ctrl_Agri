import type { TaskReminderState } from '@/lib/agronomy/reminders';
export type { TaskReminderState } from '@/lib/agronomy/reminders';
import type { ScoutingVisitRecord } from '@/lib/agronomy/scouting';
import type {
  CropCycleRecord,
  FarmerProfile,
  FarmRecord,
} from '@/lib/schemas/onboarding';
import type { SupportedCrop } from '@/types/crop';

const STORAGE_KEY = 'ctrl_agri_demo_workspace_v1';

export interface WeeklyScoutingReportSummary {
  id: string;
  cycleId: string;
  visitDate: string;
  samplesCount: number;
  summary: string;
  trendLabel: 'Stable' | 'Watch Closely' | 'First Visit';
  isDemoData?: boolean;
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
    crop?: SupportedCrop;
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

export function createEmptyWorkspace(): DemoWorkspaceState {
  return { ...EMPTY_DEMO_STATE };
}

export function createRealisticDemoWorkspace(): DemoWorkspaceState {
  return { ...EMPTY_DEMO_STATE };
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

    // Purge any legacy sample state from earlier preview sessions
    if (parsed.isDemoSample === true) {
      window.localStorage.removeItem(STORAGE_KEY);
      return { ok: true, data: EMPTY_DEMO_STATE };
    }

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
        isDemoSample: false,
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
