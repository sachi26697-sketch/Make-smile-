import Link from 'next/link';

export function Logo({ className = '', href = '/' }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={`logo ${className}`} aria-label="MAKE SMILE home">
      <span className="logo-mark" aria-hidden="true">
        <svg viewBox="0 0 40 40" fill="none">
          <path d="M10 21.5c2.8 5.2 7 7.5 10 7.5s7.2-2.3 10-7.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M20 5v5M5 20h5M30 20h5M9 9l3.5 3.5M31 9l-3.5 3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="14" cy="16" r="1.3" fill="currentColor" />
          <circle cx="26" cy="16" r="1.3" fill="currentColor" />
        </svg>
      </span>
      <span className="logo-wordmark">MAKE <span>SMILE</span></span>
    </Link>
  );
}
