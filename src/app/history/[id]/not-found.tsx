import Link from 'next/link';

// Shown when a report ID doesn't exist or belongs to another user. Deliberately
// the same message either way, so it doesn't reveal which IDs exist.
export default function ReportNotFound() {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-surface px-6 py-16 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Report not found</h1>
      <p className="max-w-sm text-muted">This report doesn&apos;t exist or isn&apos;t in your history.</p>
      <Link
        href="/history"
        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
      >
        View your history
      </Link>
    </div>
  );
}
