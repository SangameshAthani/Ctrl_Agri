import { describe, expect, it } from 'vitest';
import { lookupMaintenanceSchedule } from './maintenanceSchedule';
import { upsertTaskReminder, type TaskReminderState } from './reminders';
import { DemoFallbackWeatherProvider } from '@/lib/weather/weatherService';

describe('maintenance schedule lookup', () => {
  it('returns versioned schedule with source and review date for supported stage', () => {
    const res = lookupMaintenanceSchedule('tomato', 28);
    expect(res.status).toBe('available');
    if (res.status === 'available') {
      expect(res.schedule.version).toBe('demo-schedule-v1.0');
      expect(res.schedule.reviewedAt).toBe('2026-11-30');
      expect(res.currentStage.stageLabel).toBe('Vegetative Growth');
    }
  });

  it('returns missing schedule message and expert review flag when data is missing', () => {
    const missingCrop = lookupMaintenanceSchedule('cotton', 20);
    expect(missingCrop.status).toBe('missing');
    if (missingCrop.status === 'missing') {
      expect(missingCrop.message).toBe(
        'Schedule not available for this crop/stage.',
      );
      expect(missingCrop.allowExpertReview).toBe(true);
    }

    const missingStage = lookupMaintenanceSchedule('tomato', 110);
    expect(missingStage.status).toBe('missing');
  });
});

describe('weather provider boundary', () => {
  const provider = new DemoFallbackWeatherProvider();

  it('never returns fabricated forecasts when API key is not configured', async () => {
    const res = await provider.getAdvisory({
      district: 'Nashik',
      state: 'Maharashtra',
    });
    expect(res.status).toBe('demo-unconfigured');
    expect(res.updatedAt).toBeNull();
  });

  it('returns clear unavailable state when weather service fails', async () => {
    const res = await provider.getAdvisory({
      district: 'Nashik',
      state: 'Maharashtra',
      simulateUnavailable: true,
    });
    expect(res.status).toBe('unavailable');
    expect(res.headline).toContain('unavailable');
  });
});

describe('reminder deduplication & snooze', () => {
  it('completes and snoozes tasks without creating duplicate reminders', () => {
    let list: TaskReminderState[] = [];
    list = upsertTaskReminder(list, {
      taskId: 'tom-veg-1',
      defaultReminderDate: '2026-11-30',
      action: 'snooze',
      snoozeDays: 2,
      todayIso: '2026-11-30',
    });
    list = upsertTaskReminder(list, {
      taskId: 'tom-veg-1',
      defaultReminderDate: '2026-11-30',
      action: 'complete',
      todayIso: '2026-11-30',
    });
    expect(list).toHaveLength(1);
    expect(list[0].completed).toBe(true);
    expect(list[0].reminderDate).toBe('2026-12-02');
    expect(list[0].snoozedCount).toBe(1);
  });
});
