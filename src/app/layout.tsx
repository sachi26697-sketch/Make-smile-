import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/fraunces/400.css';
import '@fontsource/fraunces/400-italic.css';
import '@fontsource/fraunces/600.css';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/600.css';
import '@fontsource/manrope/700.css';
import '@fontsource/caveat/500.css';
import '@fontsource/caveat/600.css';
import '@fontsource/dm-serif-display/400.css';
import '@fontsource/dm-serif-display/400-italic.css';
import './globals.css';
import './experiences.css';
import './editor.css';
import './phase5.css';
import './publishing.css';
import './admin.css';
import { AuthProvider } from '@/components/auth/auth-provider';

export const metadata: Metadata = {
  metadataBase: process.env.NEXT_PUBLIC_APP_URL ? new URL(process.env.NEXT_PUBLIC_APP_URL) : undefined,
  title: { default: 'MAKE SMILE — Create a smile. Share a memory.', template: '%s | MAKE SMILE' },
  description: 'Turn meaningful moments into beautiful interactive websites with MAKE SMILE.',
  openGraph: { title: 'MAKE SMILE', description: 'Create a smile. Share a memory.', type: 'website' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
