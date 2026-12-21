'use client';

import { authClient } from '@/lib/auth-client';

export function UserMenu() {
  const { data: session } = authClient.useSession();

  if (!session) return null;

  async function signOut() {
    await authClient.signOut();
    // Full page load so no cached signed-in pages survive in the client router.
    window.location.replace('/sign-in');
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="hidden text-muted sm:inline">{session.user.name || session.user.email}</span>
      <button
        type="button"
        onClick={signOut}
        className="rounded-md border border-border px-3 py-1.5 font-medium transition-colors hover:bg-accent"
      >
        Sign out
      </button>
    </div>
  );
}
