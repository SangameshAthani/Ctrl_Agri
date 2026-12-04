'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  AgriFeatureIcon,
  CircularProgressRing,
  CropIllustration,
  PhotoAngleDiagram,
} from '@/components/ui/CropVisuals';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  callPlantNetIdentifyApi,
  compressImageForPlantNetClient,
} from '@/lib/plantnet/plantnetClient';
import {
  computeFieldTestSummary,
  type PlantNetFieldSampleSlot,
  type PlantNetOrgan,
} from '@/lib/plantnet/plantnetTypes';

export { computeFieldTestSummary };

const STORAGE_KEY = 'ctrl_agri_plantnet_field_test_v1';

const INITIAL_SLOTS: PlantNetFieldSampleSlot[] = [
  { slotNumber: 1, label: 'Sample Plant 01', status: 'empty', organ: 'auto' },
  { slotNumber: 2, label: 'Sample Plant 02', status: 'empty', organ: 'auto' },
  { slotNumber: 3, label: 'Sample Plant 03', status: 'empty', organ: 'auto' },
  { slotNumber: 4, label: 'Sample Plant 04', status: 'empty', organ: 'auto' },
  { slotNumber: 5, label: 'Sample Plant 05', status: 'empty', organ: 'auto' },
  { slotNumber: 6, label: 'Sample Plant 06', status: 'empty', organ: 'auto' },
];

export interface PlantNetFieldTestSectionProps {
  cropName?: string;
  visitLabel?: string;
  compact?: boolean;
}

function loadSavedSlotsFromStorage(): PlantNetFieldSampleSlot[] {
  if (typeof window === 'undefined') return INITIAL_SLOTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlantNetFieldSampleSlot[];
      if (Array.isArray(parsed) && parsed.length === 6) {
        return INITIAL_SLOTS.map((initSlot, index) => {
          const saved = parsed[index];
          if (!saved) return initSlot;
          return {
            ...initSlot,
            ...saved,
            status:
              saved.status === 'scanning'
                ? saved.previewDataUrl
                  ? 'ready'
                  : 'empty'
                : saved.status,
          };
        });
      }
    }
  } catch {
    // Ignore malformed storage
  }
  return INITIAL_SLOTS;
}

export default function PlantNetFieldTestSection({
  cropName,
  visitLabel,
}: PlantNetFieldTestSectionProps) {
  const [slots, setSlots] = useState<PlantNetFieldSampleSlot[]>(
    loadSavedSlotsFromStorage
  );
  const abortControllersRef = useRef<Record<number, AbortController | null>>(
    {}
  );

  // Persist changes to localStorage
  useEffect(() => {
    try {
      const serializable = slots.map((slot) => ({
        slotNumber: slot.slotNumber,
        label: slot.label,
        status: slot.status === 'scanning' ? 'ready' : slot.status,
        fileName: slot.fileName,
        previewDataUrl: slot.previewDataUrl,
        cleanBase64: slot.cleanBase64,
        mimeType: slot.mimeType,
        imageHash: slot.imageHash,
        organ: slot.organ ?? 'auto',
        result: slot.result,
        errorMessage: slot.errorMessage,
        updatedAt: slot.updatedAt,
      }));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      try {
        const lightSerializable = slots.map((slot) => ({
          slotNumber: slot.slotNumber,
          label: slot.label,
          status: slot.status === 'scanning' ? 'empty' : slot.status,
          fileName: slot.fileName,
          organ: slot.organ ?? 'auto',
          result: slot.result,
          errorMessage: slot.errorMessage,
          updatedAt: slot.updatedAt,
        }));
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(lightSerializable)
        );
      } catch {
        // Ignore storage errors
      }
    }
  }, [slots]);

  const summary = useMemo(() => computeFieldTestSummary(slots), [slots]);

  const updateSlot = (
    slotNumber: 1 | 2 | 3 | 4 | 5 | 6,
    updater: (prev: PlantNetFieldSampleSlot) => PlantNetFieldSampleSlot
  ) => {
    setSlots((prev) =>
      prev.map((slot) =>
        slot.slotNumber === slotNumber ? updater(slot) : slot
      )
    );
  };

  const runIdentificationForSlot = async (
    slotNumber: 1 | 2 | 3 | 4 | 5 | 6,
    cleanBase64: string,
    imageHash: string,
    organ: PlantNetOrgan = 'auto',
    bypassCache = false
  ) => {
    if (abortControllersRef.current[slotNumber]) {
      abortControllersRef.current[slotNumber]?.abort();
    }
    const controller = new AbortController();
    abortControllersRef.current[slotNumber] = controller;

    updateSlot(slotNumber, (prev) => ({
      ...prev,
      status: 'scanning',
      errorMessage: undefined,
      updatedAt: new Date().toISOString(),
    }));

    try {
      const result = await callPlantNetIdentifyApi({
        cleanBase64,
        imageHash,
        organ,
        bypassCache,
        signal: controller.signal,
      });

      updateSlot(slotNumber, (prev) => ({
        ...prev,
        status: result.identified ? 'identified' : 'uncertain',
        result,
        errorMessage: undefined,
        updatedAt: new Date().toISOString(),
      }));
    } catch (err) {
      if (
        err instanceof Error &&
        (err.name === 'AbortError' || /aborted/i.test(err.message))
      ) {
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to identify plant sample. Please retry.';
      updateSlot(slotNumber, (prev) => ({
        ...prev,
        status: 'failed',
        errorMessage: message,
        updatedAt: new Date().toISOString(),
      }));
    }
  };

  const handleFileSelected = async (
    slotNumber: 1 | 2 | 3 | 4 | 5 | 6,
    file: File | null
  ) => {
    if (!file) return;

    try {
      const compressed = await compressImageForPlantNetClient(file);
      const currentSlot = slots.find((s) => s.slotNumber === slotNumber);
      const organ = currentSlot?.organ ?? 'auto';

      updateSlot(slotNumber, (prev) => ({
        ...prev,
        status: 'ready',
        fileName: file.name,
        previewDataUrl: compressed.previewDataUrl,
        cleanBase64: compressed.cleanBase64,
        mimeType: compressed.mimeType,
        imageHash: compressed.imageHash,
        errorMessage: undefined,
        updatedAt: new Date().toISOString(),
      }));

      await runIdentificationForSlot(
        slotNumber,
        compressed.cleanBase64,
        compressed.imageHash,
        organ,
        false
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Invalid or corrupted image file. Please try another photograph.';
      updateSlot(slotNumber, (prev) => ({
        ...prev,
        status: 'failed',
        fileName: file.name,
        errorMessage: message,
        updatedAt: new Date().toISOString(),
      }));
    }
  };

  const handleIdentifyClick = async (slot: PlantNetFieldSampleSlot) => {
    if (slot.status === 'scanning' || !slot.cleanBase64) return;
    await runIdentificationForSlot(
      slot.slotNumber,
      slot.cleanBase64,
      slot.imageHash || '',
      slot.organ ?? 'auto',
      slot.status === 'failed' || slot.status === 'uncertain'
    );
  };

  const handleClearSlot = (slotNumber: 1 | 2 | 3 | 4 | 5 | 6) => {
    if (abortControllersRef.current[slotNumber]) {
      abortControllersRef.current[slotNumber]?.abort();
    }
    updateSlot(slotNumber, (prev) => ({
      slotNumber: prev.slotNumber,
      label: prev.label,
      status: 'empty',
      organ: 'auto',
    }));
  };

  const handleExportCsv = () => {
    const headers = [
      'Sample Slot',
      'Status',
      'Common Name',
      'Scientific Name',
      'Family',
      'Genus',
      'Confidence (%)',
      'Alternative Matches',
      'Ctrl_Agri Crop Match',
      'API Response Time (ms)',
      'Timestamp',
    ];

    const rows = slots.map((slot) => {
      const res = slot.result;
      const altMatches = res?.matches
        ? res.matches
            .slice(1, 5)
            .map(
              (m) =>
                `${m.commonName} (${m.scientificNameWithoutAuthor}: ${m.confidencePct}%)`
            )
            .join(' | ')
        : '';

      return [
        slot.label,
        slot.status.toUpperCase(),
        res?.commonName ?? (slot.errorMessage ? 'Failed' : 'Not Tested'),
        res?.scientificName ?? '-',
        res?.family ?? '-',
        res?.genus ?? '-',
        res ? `${res.confidencePct}%` : '-',
        altMatches || '-',
        res?.cropMaintenanceInfo?.cropName ?? '-',
        res?.responseTimeMs ? `${res.responseTimeMs}` : '-',
        res?.analyzedAt ?? slot.updatedAt ?? '-',
      ];
    });

    const summaryRows = [
      [],
      ['FIELD TEST SUMMARY'],
      ['Total Samples', String(summary.totalSamples)],
      [
        'Successfully Identified',
        `${summary.completedCount}/${summary.totalSamples} completed`,
      ],
      ['Uncertain Identifications', String(summary.uncertainCount)],
      ['Failed Scans', String(summary.failedCount)],
      ['Average API Response Time (ms)', `${summary.averageResponseTimeMs} ms`],
    ];

    const escapeCell = (val: string) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;
    const csvContent = [
      headers.map(escapeCell).join(','),
      ...rows.map((r) => r.map(escapeCell).join(',')),
      ...summaryRows.map((r) => r.map(escapeCell).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Ctrl_Agri_PlantNet_Field_Test_6_Samples_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrintSummary = () => {
    window.print();
  };

  const progressPercentage = Math.round(
    (summary.completedCount / summary.totalSamples) * 100
  );

  return (
    <Card>
      <section aria-label="Plant Identification – Field Test (6 Samples)">
        {/* Header & Visual 0/6..6/6 Progress Indicator */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--color-border)] pb-4">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-13 w-13 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)]">
              <AgriFeatureIcon name="field-visit" className="h-7 w-7" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone="info">
                  Pl@ntNet v2 Live Botanical Engine
                </StatusBadge>
                {cropName && (
                  <span className="text-xs font-bold text-[var(--color-ink-muted)]">
                    Active Crop:{' '}
                    <strong className="text-[var(--color-ink)]">{cropName}</strong>
                  </span>
                )}
                {visitLabel && (
                  <span className="text-xs font-medium text-[var(--color-ink-muted)]">
                    • {visitLabel}
                  </span>
                )}
              </div>
              <h2 className="mt-1 text-lg sm:text-xl font-extrabold text-[var(--color-ink)]">
                Plant Identification – Field Test (6 Samples)
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm font-medium text-[var(--color-ink-muted)]">
                Tap Camera or Gallery on each card to test up to 6 plant photos in the field.
              </p>
            </div>
          </div>

          {/* Circular + Horizontal Progress Indicator */}
          <div className="flex items-center gap-3.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3.5 py-2.5 shrink-0">
            <CircularProgressRing
              value={summary.completedCount}
              max={summary.totalSamples}
              size={58}
              label={`${summary.completedCount}/${summary.totalSamples}`}
              sublabel="Done"
              tone="green"
            />
            <div className="space-y-1.5">
              <span
                data-testid="field-test-progress-counter"
                className="inline-block rounded-[var(--radius-sm)] bg-[var(--color-leaf-50)] border border-[var(--color-forest-700)] px-2.5 py-1 text-xs font-extrabold text-[var(--color-forest-900)] tabular-nums"
              >
                {summary.completedCount}/{summary.totalSamples} completed
              </span>
              <div className="w-36 h-2 rounded-full bg-[var(--color-surface)] overflow-hidden border border-[var(--color-border)]">
                <div
                  className="h-full bg-[var(--color-forest-900)] transition-all duration-300"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* 6 Visual Sample Cards Grid */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {slots.map((slot) => {
            const isScanning = slot.status === 'scanning';
            const isIdentified = slot.status === 'identified';
            const isUncertain = slot.status === 'uncertain';
            const isFailed = slot.status === 'failed';
            const res = slot.result;

            return (
              <div
                key={slot.slotNumber}
                data-testid={`sample-slot-${slot.slotNumber}`}
                className={`flex flex-col justify-between rounded-[var(--radius-xl)] border p-4 transition-all ${
                  isIdentified
                    ? 'border-[var(--color-leaf-500)] bg-[var(--color-leaf-50)]/30 shadow-xs'
                    : isUncertain
                      ? 'border-[#F59E0B] bg-[#FFFBEB]/40'
                      : isFailed
                        ? 'border-[#FECACA] bg-[#FEF2F2]/40'
                        : 'border-[var(--color-border)] bg-[var(--color-surface-subtle)]'
                }`}
              >
                <div>
                  {/* Sample Number Badge & Visual Status */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-forest-900)] text-xs font-extrabold text-white tabular-nums">
                        0{slot.slotNumber}
                      </span>
                      <h3 className="text-sm font-extrabold text-[var(--color-ink)]">
                        {slot.label}
                      </h3>
                    </div>

                    {isIdentified && (
                      <StatusBadge tone="success">✓ Identified</StatusBadge>
                    )}
                    {isUncertain && (
                      <StatusBadge tone="warning">Uncertain</StatusBadge>
                    )}
                    {isFailed && <StatusBadge tone="error">Failed</StatusBadge>}
                    {isScanning && (
                      <StatusBadge tone="info">Scanning...</StatusBadge>
                    )}
                    {slot.status === 'empty' && (
                      <StatusBadge tone="neutral">Not Started</StatusBadge>
                    )}
                    {slot.status === 'ready' && (
                      <StatusBadge tone="info">Ready</StatusBadge>
                    )}
                  </div>

                  {/* Image Preview or Visual Angle Illustration */}
                  {slot.previewDataUrl ? (
                    <div className="relative mb-3 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white aspect-video flex items-center justify-center shadow-2xs">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={slot.previewDataUrl}
                        alt={`${slot.label} preview`}
                        className="h-full w-full object-cover"
                      />
                      {isScanning && (
                        <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center gap-2 p-3 text-center">
                          <div className="pointer-events-none absolute inset-0 overflow-hidden">
                            <div className="animate-scan-sweep h-1.5 w-full bg-[#4CAF50] shadow-[0_0_12px_#4CAF50]" />
                          </div>
                          <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          <span className="text-xs font-bold text-white">
                            Identifying your plant...
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mb-3 flex flex-col items-center justify-center rounded-[var(--radius-lg)] border-2 border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] py-5 px-3 text-center">
                      <PhotoAngleDiagram
                        slot={slot.slotNumber}
                        className="h-14 w-14 mb-2"
                      />
                      <p className="text-xs font-extrabold text-[var(--color-ink)]">
                        Snap leaf, flower, or fruit photo
                      </p>
                      <p className="text-[11px] font-medium text-[var(--color-ink-muted)] mt-0.5">
                        Tap Camera or Gallery below
                      </p>
                    </div>
                  )}

                  {/* Large Touch-Friendly Camera & Gallery Buttons */}
                  <div className="grid grid-cols-2 gap-2.5 mb-3">
                    <label
                      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-forest-900)] px-3 py-2 text-xs font-extrabold text-white shadow-2xs hover:bg-[var(--color-forest-800)] transition cursor-pointer ${
                        isScanning ? 'opacity-50 pointer-events-none' : ''
                      }`}
                    >
                      <AgriFeatureIcon name="camera" className="h-4 w-4" />
                      <span>Camera</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        disabled={isScanning}
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          void handleFileSelected(slot.slotNumber, file);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <label
                      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 py-2 text-xs font-extrabold text-[var(--color-ink)] hover:bg-[var(--color-leaf-50)] transition cursor-pointer ${
                        isScanning ? 'opacity-50 pointer-events-none' : ''
                      }`}
                    >
                      <AgriFeatureIcon name="upload" className="h-4 w-4" />
                      <span>Gallery</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/*"
                        className="hidden"
                        disabled={isScanning}
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          void handleFileSelected(slot.slotNumber, file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  {/* Visual Identification Result Card */}
                  {isIdentified && res && (
                    <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 space-y-2.5 text-xs shadow-2xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {res.matchedCropId && (
                            <CropIllustration
                              crop={res.matchedCropId}
                              className="h-10 w-10 shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-[10px] uppercase tracking-wider text-[var(--color-forest-800)] font-extrabold">
                              Predicted Plant
                            </p>
                            <p className="text-sm font-extrabold text-[var(--color-ink)] truncate">
                              {res.commonName}
                            </p>
                            <p className="italic text-[var(--color-ink-muted)] text-xs truncate">
                              {res.scientificName}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <StatusBadge tone="success">
                            {res.confidencePct}%
                          </StatusBadge>
                          <p className="text-[10px] text-[var(--color-ink-muted)] font-semibold mt-0.5 tabular-nums">
                            {res.responseTimeMs} ms
                          </p>
                        </div>
                      </div>

                      {/* Visual Confidence Bar */}
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-leaf-100)]">
                        <div
                          className="h-full rounded-full bg-[var(--color-forest-900)] transition-all duration-300"
                          style={{
                            width: `${Math.min(100, Math.max(8, res.confidencePct))}%`,
                          }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--color-ink-muted)]">
                        <span>
                          Family:{' '}
                          <strong className="text-[var(--color-ink)]">
                            {res.family}
                          </strong>
                        </span>
                        <span>
                          Genus:{' '}
                          <strong className="text-[var(--color-ink)]">
                            {res.genus}
                          </strong>
                        </span>
                      </div>

                      {/* Alternative Matches */}
                      {res.matches && res.matches.length > 1 && (
                        <details className="pt-1.5 border-t border-[var(--color-border)]">
                          <summary className="cursor-pointer text-[11px] font-bold text-[var(--color-forest-900)]">
                            Alternative matches ({res.matches.length - 1})
                          </summary>
                          <ul className="mt-1.5 space-y-1">
                            {res.matches.slice(1, 5).map((alt) => (
                              <li
                                key={`${alt.scientificName}-${alt.rank}`}
                                className="flex items-center justify-between text-[11px] text-[var(--color-ink)]"
                              >
                                <span className="truncate pr-2">
                                  {alt.commonName}{' '}
                                  <em className="text-[var(--color-ink-muted)]">
                                    ({alt.scientificNameWithoutAuthor})
                                  </em>
                                </span>
                                <span className="font-bold text-[var(--color-forest-900)] shrink-0 tabular-nums">
                                  {alt.confidencePct}%
                                </span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </div>
                  )}

                  {/* Uncertain Result State */}
                  {isUncertain && (
                    <div className="rounded-[var(--radius-md)] border border-[#F59E0B] bg-[#FFFBEB] p-3 text-xs text-[#92400E] space-y-1">
                      <p className="font-bold leading-relaxed">
                        {res?.message ||
                          'Plant identification is uncertain. Please capture another photograph showing clear leaves, flowers, or fruits.'}
                      </p>
                      {res && res.confidencePct > 0 && (
                        <p className="text-[11px] font-medium">
                          Closest match: {res.commonName} ({res.confidencePct}%)
                        </p>
                      )}
                    </div>
                  )}

                  {/* Failed Result State */}
                  {isFailed && (
                    <div className="rounded-[var(--radius-md)] border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
                      <p className="font-bold leading-relaxed">
                        {slot.errorMessage ||
                          'Scan failed. Please retry or select another photograph.'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Action Buttons (Identify / Retry / Reset) */}
                {slot.previewDataUrl && (
                  <div className="mt-3 pt-2.5 border-t border-[var(--color-border)] flex items-center justify-between gap-2">
                    <Button
                      variant="primary"
                      disabled={isScanning}
                      onClick={() => void handleIdentifyClick(slot)}
                      className="flex-1 text-xs"
                    >
                      {isScanning
                        ? 'Identifying your plant...'
                        : isIdentified || isUncertain || isFailed
                        ? 'Retry Identification'
                        : 'Identify Plant'}
                    </Button>

                    <Button
                      variant="outline"
                      disabled={isScanning}
                      onClick={() => handleClearSlot(slot.slotNumber)}
                      className="text-xs"
                    >
                      Reset
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Visual Field Test Summary & Export */}
        <div className="mt-6 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--color-border)] pb-3">
            <div>
              <h3 className="text-base font-extrabold text-[var(--color-ink)]">
                Field Test Summary (6-Sample Report)
              </h3>
              <p className="text-xs font-medium text-[var(--color-ink-muted)]">
                Visual summary of all 6 plant sample identifications
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={handleExportCsv}>
                Export CSV
              </Button>
              <Button variant="outline" onClick={handlePrintSummary}>
                Print / PDF Report
              </Button>
            </div>
          </div>

          {/* Summary KPI Metrics */}
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-3 tabular-nums">
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <p className="text-[11px] uppercase tracking-wider font-bold text-[var(--color-ink-muted)]">
                Total Samples
              </p>
              <p className="mt-1 text-xl font-extrabold text-[var(--color-ink)]">
                {summary.totalSamples}
              </p>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <p className="text-[11px] uppercase tracking-wider text-[var(--color-forest-800)] font-bold">
                Identified
              </p>
              <p className="mt-1 text-xl font-extrabold text-[var(--color-forest-900)]">
                {summary.completedCount}
              </p>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#92400E] font-bold">
                Uncertain
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#92400E]">
                {summary.uncertainCount}
              </p>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#991B1B] font-bold">
                Failed
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#991B1B]">
                {summary.failedCount}
              </p>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 col-span-2 sm:col-span-1">
              <p className="text-[11px] uppercase tracking-wider text-[var(--color-ink-muted)] font-bold">
                Avg Speed
              </p>
              <p className="mt-1 text-xl font-extrabold text-[var(--color-ink)]">
                {summary.averageResponseTimeMs > 0
                  ? `${summary.averageResponseTimeMs} ms`
                  : '—'}
              </p>
            </div>
          </div>

          {/* Visual 6-Sample Outcome Strip */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {slots.map((slot) => {
              const res = slot.result;
              return (
                <div
                  key={slot.slotNumber}
                  className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--color-leaf-50)] font-extrabold text-[var(--color-forest-900)]">
                      0{slot.slotNumber}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-extrabold text-[var(--color-ink)]">
                        {res?.commonName ?? slot.label}
                      </p>
                      <p className="truncate text-[11px] italic text-[var(--color-ink-muted)]">
                        {res?.scientificName ?? 'Not tested yet'}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    {slot.status === 'identified' && res && (
                      <StatusBadge tone="success">
                        {res.confidencePct}%
                      </StatusBadge>
                    )}
                    {slot.status === 'uncertain' && (
                      <StatusBadge tone="warning">Uncertain</StatusBadge>
                    )}
                    {slot.status === 'failed' && (
                      <StatusBadge tone="error">Failed</StatusBadge>
                    )}
                    {(slot.status === 'empty' || slot.status === 'ready') && (
                      <StatusBadge tone="neutral">Pending</StatusBadge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </Card>
  );
}
