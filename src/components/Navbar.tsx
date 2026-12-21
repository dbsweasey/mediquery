import Link from 'next/link';
import { Suspense } from 'react';
import { FeedbackButton } from './FeedbackButton';
import { NavLinkList, NavLinks } from './NavLinks';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';

// Add new pages here as they're created.
const links = [
  { href: '/', label: 'Research' },
  { href: '/history', label: 'History' },
];

export function Navbar() {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-background/85 backdrop-blur">
      <nav className="mx-auto flex h-14 w-full max-w-4xl items-center gap-6 px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-lg leading-none text-primary-foreground"
          >
            +
          </span>
          MediQuery
        </Link>
        <Suspense fallback={<NavLinkList links={links} />}>
          <NavLinks links={links} />
        </Suspense>
        <div className="ml-auto flex items-center gap-2">
          <FeedbackButton />
          <UserMenu />
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}
