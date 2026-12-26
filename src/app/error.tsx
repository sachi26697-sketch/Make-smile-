'use client';

import { Icon } from '@/components/ui/icon';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="not-found-page"><div className="not-found-card"><span className="handwritten">Let’s try that again.</span><h1>Something didn’t load as expected.</h1><p>Your templates are still here. Try reloading this page.</p><button type="button" className="button button-primary button-lg" onClick={reset}>Try again <Icon name="arrow-right" /></button></div></main>;
}
