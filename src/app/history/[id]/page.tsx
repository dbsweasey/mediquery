import { Suspense } from 'react';
import { connection } from 'next/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { authConfigured } from '@/lib/auth';
import { formatDate, requireUser } from '@/lib/current-user';
import { getReport } from '@/lib/reports';
import { Report } from '@/components/Report';
import { ReportActions } from '@/components/ReportActions';
import { DbNotConfigured } from '@/components/DbNotConfigured';

export const metadata: Metadata = { title: 'Report · MediQuery' };

export default function SavedReportPage({ params }: PageProps<'/history/[id]'>) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-10">
      <Link href="/history" className="text-sm font-medium text-primary hover:underline">
        ← Back to history
      </Link>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />}>
        <SavedReport params={params} />
      </Suspense>
    </main>
  );
}

async function SavedReport({ params }: { params: PageProps<'/history/[id]'>['params'] }) {
  // Runtime check (not at build), so a DATABASE_URL set only at runtime still works.
  await connection();
  if (!authConfigured) return <DbNotConfigured />;

  const { id } = await params;
  const user = await requireUser(`/history/${id}`);
  const report = await getReport(user.id, id);
  if (!report) notFound();

  return (
    <article data-print-target className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{report.question}</h1>
          <time dateTime={report.createdAt.toISOString()} className="text-sm text-muted">
            {formatDate(report.createdAt)}
          </time>
        </div>
        <ReportActions reportId={report.id} question={report.question} />
      </header>
      <div className="rounded-2xl border border-border bg-surface p-6">
        <Report text={report.content} />
      </div>
    </article>
  );
}
