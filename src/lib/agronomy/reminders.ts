import { addDaysIsoDate } from '@/lib/agronomy/das';

export interface TaskReminderState {
  taskId: string;
  completed: boolean;
  completedAt?: string;
  reminderDate: string;
  snoozedCount: number;
}

/**
 * Updates or creates a single deduplicated reminder entry per taskId.
 * Never creates duplicate reminders for the same task.
 */
export function upsertTaskReminder(
  existing: readonly TaskReminderState[],
  params: {
    taskId: string;
    defaultReminderDate: string;
    action: 'complete' | 'reopen' | 'snooze';
    snoozeDays?: number;
    todayIso: string;
  },
): TaskReminderState[] {
  const index = existing.findIndex((item) => item.taskId === params.taskId);
  const current: TaskReminderState =
    index >= 0
      ? existing[index]
      : {
          taskId: params.taskId,
          completed: false,
          reminderDate: params.defaultReminderDate,
          snoozedCount: 0,
        };

  let updated: TaskReminderState;
  if (params.action === 'complete') {
    updated = {
      ...current,
      completed: true,
      completedAt: params.todayIso,
    };
  } else if (params.action === 'reopen') {
    updated = {
      ...current,
      completed: false,
      completedAt: undefined,
    };
  } else {
    const baseDate =
      current.reminderDate >= params.todayIso
        ? current.reminderDate
        : params.todayIso;
    const nextDate =
      addDaysIsoDate(baseDate, params.snoozeDays ?? 2) ?? baseDate;
    updated = {
      ...current,
      completed: false,
      reminderDate: nextDate,
      snoozedCount: current.snoozedCount + 1,
    };
  }

  // Deduplicate by taskId
  const filtered = existing.filter((item) => item.taskId !== params.taskId);
  return [...filtered, updated];
}
