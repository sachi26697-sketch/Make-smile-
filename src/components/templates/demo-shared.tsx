'use client';

import Image from 'next/image';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import type { DemoContent } from '@/lib/templates/types';

export type DemoProps = { content: DemoContent; accent: string };

export function DemoCard({ children, accent, className = '' }: { children: ReactNode; accent: string; className?: string }) {
  return <div className={`demo-card ${className}`} style={{ '--demo-accent': accent } as CSSProperties}>{children}</div>;
}

export function Confetti({ count = 14 }: { count?: number }) {
  return (
    <div className="demo-confetti" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          style={{
            left: `${4 + (index * 13) % 92}%`,
            background: index % 3 === 0 ? '#f2b84b' : index % 3 === 1 ? '#e85d75' : '#78917d',
            '--confetti-delay': `${index * 35}ms`,
            '--confetti-distance': `${90 + index * 5}px`,
            '--confetti-rotate': `${180 + index * 20}deg`,
          } as CSSProperties}
        />
      ))}
    </div>
  );
}

export function DemoImage({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  return <div className={`demo-image ${className}`}><Image src={src} alt={alt} fill priority sizes="(max-width: 768px) 90vw, 42vw" /></div>;
}

export function CopyMemoryButton({ text, label = 'Copy this memory' }: { text: string; label?: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  async function copy() {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      setStatus('copied');
    } catch {
      setStatus('error');
    }
  }
  return (
    <div className="copy-memory">
      <button type="button" className="button button-secondary button-sm" onClick={copy}>
        <Icon name="copy" /> {status === 'copied' ? 'Copied' : label}
      </button>
      <span className="sr-only" aria-live="polite">
        {status === 'copied' ? 'Memory copied to clipboard.' : status === 'error' ? 'Clipboard is unavailable. Select the text to copy it.' : ''}
      </span>
      {status === 'error' ? <small className="copy-error">Clipboard is unavailable here. Select the message to copy it.</small> : null}
    </div>
  );
}
