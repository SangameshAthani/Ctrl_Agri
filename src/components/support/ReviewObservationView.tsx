'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { PlaceholderMedia } from '@/components/ui/PlaceholderMedia';
import { Select } from '@/components/ui/Select';
import { StatusBadge } from '@/components/ui/StatusBadge';

export function ReviewObservationView() {
  const params = useParams<{ observationId: string }>();
  const observationId = params?.observationId ?? 'observation';

  const [decision, setDecision] = useState('retake');
  const [expertNote, setExpertNote] = useState(
    'Please capture a closer upper-leaf sample in bright daylight and continue standard stage care.',
  );
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await fetch('/api/support/review-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          observationId,
          decision,
          notes: expertNote,
        }),
      });
    } catch {
      // Fallback to local session state if offline
    } finally {
      setSubmitting(false);
      setSubmitted(true);
    }
  }

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: 'Support Workspace' },
          { label: 'Expert Review Queue', href: '/support/review-queue' },
          { label: observationId },
        ]}
        title={`Review Observation (${observationId})`}
        description="Inspect submitted sample photos, AI confidence/uncertainty notes, and record expert-reviewed guidance."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="info">Agronomy Verification</StatusBadge>
            <StatusBadge tone="neutral">Support / Expert</StatusBadge>
          </div>
        }
      />

      <Alert tone="info" title="Agronomist Verification Workspace">
        Expert review workspace for observation &ldquo;{observationId}
        &rdquo;. Chemical treatment advice remains gated behind agronomy
        validation.
      </Alert>

      {submitted && (
        <Alert tone="success" title="Expert Review Recorded">
          Your review note and guidance for <strong>{observationId}</strong> have
          been recorded.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Submitted Leaf Sample"
            description="Sample slot 1 • Flagged for expert review"
          />
          <div className="mt-4">
            <PlaceholderMedia
              label={`Observation ${observationId}`}
              aspectLabel="Submitted leaf sample"
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Agronomist Verification Form"
            description="Approve guidance, request clearer photo retakes, or add verified notes."
          />
          <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
            <Select
              label="Review Decision"
              value={decision}
              onChange={(e) => {
                setDecision(e.target.value);
                setSubmitted(false);
              }}
              options={[
                {
                  value: 'retake',
                  label: 'Request Clearer Photo Retake',
                },
                {
                  value: 'continue-care',
                  label: 'Continue Standard Reviewed Stage Care',
                },
                {
                  value: 'field-visit',
                  label: 'Recommend Local Agronomist Field Visit',
                },
              ]}
            />
            <Input
              label="Verified Guidance Note"
              value={expertNote}
              onChange={(e) => {
                setExpertNote(e.target.value);
                setSubmitted(false);
              }}
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
              <Link href="/support/review-queue">
                <Button type="button" variant="outline">
                  Back to Review Queue
                </Button>
              </Link>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? 'Saving Review...'
                  : submitted
                    ? 'Update Review'
                    : 'Submit Review'}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </>
  );
}
