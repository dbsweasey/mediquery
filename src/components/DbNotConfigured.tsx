export function DbNotConfigured() {
  return (
    <div className="rounded-xl border border-dashed border-border bg-surface p-6 text-sm text-muted">
      Report history needs a database. Set <code className="font-mono">DATABASE_URL</code> and run{' '}
      <code className="font-mono">npm run db:migrate</code>. See <code className="font-mono">docs/AUTH_SETUP.md</code>.
    </div>
  );
}
