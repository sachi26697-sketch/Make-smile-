'use client';

import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import { CopyLinkButton } from './copy-link-button';

export function SharePanel({
  title,
  publicUrl,
  publicPath,
  qrPng,
  qrSvg,
  slug,
  qrUnavailableMessage,
  children,
}: {
  title: string;
  publicUrl: string | null;
  publicPath: string;
  qrPng: string | null;
  qrSvg: string | null;
  slug: string;
  qrUnavailableMessage?: string;
  children?: ReactNode;
}) {
  const [shareStatus, setShareStatus] = useState('');

  async function share() {
    if (!publicUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${title} — MAKE SMILE`, text: 'Open this shared memory', url: publicUrl });
        setShareStatus('Share sheet opened.');
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    setShareStatus('Native sharing is unavailable here. Use Copy URL instead.');
  }

  return (
    <section className="share-panel" aria-labelledby="share-panel-title">
      <div className="share-panel-heading">
        <p className="eyebrow">One link. One memory.</p>
        <h2 id="share-panel-title">Share {title}</h2>
        <p>This QR code and link point only to the active public snapshot. They never contain a draft, payment, or private Storage path.</p>
      </div>
      {!publicUrl ? (
        <div className="share-configuration-note" role="status">
          <Icon name="clock" />
          <p>Set <code>NEXT_PUBLIC_APP_URL</code> to the canonical production origin to enable absolute sharing and QR generation.</p>
        </div>
      ) : (
        <>
          <label className="share-url-field">Public URL<input readOnly value={publicUrl} onFocus={(event) => event.currentTarget.select()} /></label>
          <div className="share-actions">
            <CopyLinkButton url={publicUrl} />
            <button type="button" className="button button-secondary button-sm" onClick={() => void share()}><Icon name="share" />Share link</button>
            <a className="button button-ghost button-sm" href={publicPath} target="_blank" rel="noreferrer">Open website<Icon name="external" /></a>
          </div>
          {shareStatus ? <p className="share-action-status" role="status">{shareStatus}</p> : null}
        </>
      )}
      {qrPng && qrSvg ? (
        <div className="share-qr-layout">
          <div className="share-qr-image"><img src={qrPng} alt={`QR code for ${publicUrl ?? `MAKE SMILE website ${slug}`}`} width="256" height="256" /></div>
          <div className="share-qr-details">
            <h3>Scan to open</h3>
            <p>The QR encodes the exact canonical public URL, with a quiet zone and high-contrast modules.</p>
            <div className="share-downloads">
              <a className="button button-primary button-sm" href={qrPng} download={`make-smile-${slug}.png`}><Icon name="download" />Download PNG</a>
              <a className="button button-secondary button-sm" href={qrSvg} download={`make-smile-${slug}.svg`}><Icon name="download" />Download SVG</a>
            </div>
          </div>
        </div>
      ) : <p className="share-qr-unavailable">{qrUnavailableMessage ?? 'QR downloads are unavailable until the canonical domain is configured.'}</p>}
      {children ? <div className="share-management-actions">{children}</div> : null}
    </section>
  );
}
