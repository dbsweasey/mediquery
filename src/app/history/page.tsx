import { Suspense } from 'react';
import { connection } from 'next/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import { authConfigured } from '@/lib/auth';
import { formatDate, requireUser } from '@/lib/current-user';
import { listReports } from '@/lib/reports';
import { DbNotConfigured } from '@/components/DbNotConfigured';

export const metadata: Metadata = { title: 'History · MediQuery' };

export default function HistoryPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Report history</h1>
        <p className="mt-1 text-muted">Every report you&apos;ve generated, newest first.</p>
      </div>
      <Suspense fallback={<ListSkeleton />}>
        <ReportList />
      </Suspense>
    </main>
  );
}

// Strip markdown and citation links for a plain-text preview.
function toPreview(markdown: string) {
  return markdown
    .replace(/\]\([^)]*\)/g, ']')
    .replace(/[#*_>`[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function ReportList() {
  // Runtime check (not at build), so a DATABASE_URL set only at runtime still works.
  await connection();
  if (!authConfigured) return <DbNotConfigured />;

  const user = await requireUser('/history');
  const reports = await listReports(user.id);

  if (reports.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
        <p className="text-muted">No reports yet.</p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
        >
          Ask your first question
        </Link>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {reports.map((report) => (
        <li key={report.id}>
          <Link
            href={`/history/${report.id}`}
            className="block rounded-xl border border-border bg-surface p-5 transition-colors hover:border-primary hover:bg-accent"
          >
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-semibold">{report.question}</h2>
              <time dateTime={report.createdAt.toISOString()} className="shrink-0 text-xs text-muted">
                {formatDate(report.createdAt)}
              </time>
            </div>
            <p className="mt-2 line-clamp-2 text-sm text-muted">{toPreview(report.preview)}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ListSkeleton() {
  return (
    <ul className="flex flex-col gap-3" aria-busy="true" aria-label="Loading reports">
      {[0, 1, 2].map((i) => (
        <li key={i} className="h-24 animate-pulse rounded-xl border border-border bg-surface" />
      ))}
    </ul>
  );
}
