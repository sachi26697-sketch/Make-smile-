import type { NextConfig } from 'next';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;
const remotePatterns: NonNullable<NextConfig['images']>['remotePatterns'] = supabaseUrl ? [{
  protocol: supabaseUrl.protocol === 'https:' ? 'https' : 'http',
  hostname: supabaseUrl.hostname,
  port: supabaseUrl.port,
  pathname: '/storage/v1/object/public/**',
}] : [];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  allowedDevOrigins: ['127.0.0.1', 'localhost', '*.e2b.app'],
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns,
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
