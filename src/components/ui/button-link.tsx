import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from './icon';

type Variant = 'primary' | 'secondary' | 'light' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

export function ButtonLink({
  href,
  children,
  variant = 'primary',
  size = 'md',
  icon,
  className = '',
  ...props
}: {
  href: string;
  children: ReactNode;
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  className?: string;
} & Omit<React.ComponentProps<typeof Link>, 'href'>) {
  const classes = `button button-${variant} button-${size} ${className}`;
  const content = <><span>{children}</span>{icon ? <Icon name={icon} className="button-icon" /> : null}</>;

  // The auth-aware pricing page streams dynamically. A full navigation avoids
  // a Next.js RSC prefetch race on slower connections; other routes stay client-side.
  if (href.startsWith('/pricing')) {
    const {
      prefetch: _prefetch,
      scroll: _scroll,
      replace: _replace,
      legacyBehavior: _legacyBehavior,
      onNavigate: _onNavigate,
      ...anchorProps
    } = props;
    return <a href={href} className={classes} {...anchorProps}>{content}</a>;
  }

  return <Link href={href} className={classes} {...props}>{content}</Link>;
}
