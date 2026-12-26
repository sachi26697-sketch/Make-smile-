'use client';

import { useState } from 'react';
import { Icon } from '@/components/ui/icon';

async function copyText(value: string) {
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const field = document.createElement('textarea');
  field.value = value;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.appendChild(field);
  field.select();
  const copied = document.execCommand('copy');
  field.remove();
  if (!copied) throw new Error('Copy unavailable');
}

export function CopyLinkButton({ url, label = 'Copy URL' }: { url: string | null; label?: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  async function copy() {
    if (!url) return;
    try {
      await copyText(url);
      setStatus('copied');
    } catch {
      setStatus('error');
    }
  }
  return (
    <span className="copy-link-control">
      <button type="button" className="button button-secondary button-sm" disabled={!url} onClick={() => void copy()}>
        <Icon name="copy" />{status === 'copied' ? 'Copied' : label}
      </button>
      <span className="sr-only" aria-live="polite">
        {status === 'copied' ? 'Public URL copied to clipboard.' : status === 'error' ? 'Clipboard is unavailable. Select the public URL instead.' : ''}
      </span>
      {status === 'error' ? <small role="status">Copy is unavailable; select the URL instead.</small> : null}
    </span>
  );
}
