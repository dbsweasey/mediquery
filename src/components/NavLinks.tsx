'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

type NavLink = { href: string; label: string };

function isActive(href: string, pathname: string | null) {
  if (!pathname) return false;
  return href === '/' ? pathname === '/' : pathname.startsWith(href);
}

/** Plain list; with no pathname nothing is highlighted (used as the Suspense fallback). */
export function NavLinkList({ links, pathname = null }: { links: NavLink[]; pathname?: string | null }) {
  return (
    <ul className="flex items-center gap-1 text-sm">
      {links.map(({ href, label }) => {
        const active = isActive(href, pathname);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`rounded-md px-3 py-1.5 transition-colors ${
                active ? 'bg-accent font-medium text-primary' : 'text-muted hover:text-foreground'
              }`}
            >
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Highlights the current page. usePathname() suspends on dynamic routes
 * (e.g. /history/[id]) under Cache Components, so render this inside <Suspense>.
 */
export function NavLinks({ links }: { links: NavLink[] }) {
  return <NavLinkList links={links} pathname={usePathname()} />;
}
