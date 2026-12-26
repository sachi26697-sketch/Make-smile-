import type { ReactNode } from 'react';
import { SiteHeader } from '@/components/layout/site-header';
import { Footer } from '@/components/home/footer';

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main>{children}</main>
      <Footer />
    </>
  );
}
