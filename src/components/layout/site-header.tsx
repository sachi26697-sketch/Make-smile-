'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/auth-provider';
import { CreateWebsiteLink } from '@/components/layout/create-website-link';
import { homepageContent } from '@/lib/content/homepage';
import { Icon } from '@/components/ui/icon';
import { Logo } from '@/components/ui/logo';
import { Skeleton } from '@/components/ui/skeleton';

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false);
    }
    if (menuOpen) window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  async function handleSignOut() {
    setSigningOut(true);
    setSignOutError('');
    try {
      await signOut();
      router.push('/');
      router.refresh();
    } catch {
      setSignOutError('We could not sign you out. Please try again.');
    } finally {
      setSigningOut(false);
    }
  }

  const navItems = Object.values(homepageContent.navigation);

  return (
    <header className="site-header">
      <div className="site-container nav-inner">
        <Logo />
        <nav className="desktop-nav" aria-label="Main navigation">
          {navItems.map((item) => {
            const className = pathname === item.href ? 'nav-link active' : 'nav-link';
            return item.href.startsWith('/pricing') ? (
              <a key={item.label} href={item.href} className={className}>{item.label}</a>
            ) : (
              <Link key={item.label} href={item.href} className={className}>{item.label}</Link>
            );
          })}
        </nav>
        <div className="nav-actions desktop-actions">
          <Link href="/dashboard" className="nav-link">My Websites</Link>
          {isLoading ? (
            <Skeleton className="skeleton-auth" />
          ) : user ? (
            <button type="button" className="nav-link nav-button" onClick={handleSignOut} disabled={signingOut}>
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          ) : (
            <>
              <Link href="/login" className="nav-link">Login</Link>
              <Link href="/signup" className="nav-link nav-signup">Sign up</Link>
            </>
          )}
          <CreateWebsiteLink size="sm" />
        </div>
        <button
          type="button"
          className="mobile-menu-button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <Icon name={menuOpen ? 'close' : 'menu'} />
        </button>
      </div>
      {menuOpen ? (
        <div id="mobile-navigation" className="mobile-menu">
          <nav className="site-container mobile-nav" aria-label="Mobile navigation">
            {navItems.map((item) => item.href.startsWith('/pricing') ? (
              <a key={item.label} href={item.href} className="mobile-nav-link" onClick={() => setMenuOpen(false)}>{item.label}</a>
            ) : (
              <Link key={item.label} href={item.href} className="mobile-nav-link" onClick={() => setMenuOpen(false)}>{item.label}</Link>
            ))}
            <Link href="/dashboard" className="mobile-nav-link" onClick={() => setMenuOpen(false)}>My Websites</Link>
            <div className="mobile-nav-divider" />
            {isLoading ? <Skeleton className="skeleton-auth" /> : user ? (
              <button type="button" className="mobile-nav-link mobile-nav-button" onClick={handleSignOut} disabled={signingOut}>
                {signingOut ? 'Signing out…' : 'Sign out'}
              </button>
            ) : (
              <div className="mobile-auth-links">
                <Link href="/login" className="button button-secondary button-md">Login</Link>
                <Link href="/signup" className="button button-secondary button-md">Sign up</Link>
              </div>
            )}
            <CreateWebsiteLink className="mobile-create-link" />
            {signOutError ? <p className="form-error" role="alert">{signOutError}</p> : null}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
