import Link from 'next/link';
import { Icon } from '@/components/ui/icon';

export default function NotFound() {
  return <main className="not-found-page"><div className="not-found-card"><span className="handwritten">A little lost?</span><h1>This page isn’t part of the memory.</h1><p>The link may be old, or the page may have moved.</p><Link href="/#templates" className="button button-primary button-lg">Find a template <Icon name="arrow-right" /></Link></div></main>;
}
