'use client';

import { useAuth } from '@/components/auth/auth-provider';
import { ButtonLink } from '@/components/ui/button-link';
import { Skeleton } from '@/components/ui/skeleton';

export function CreateWebsiteLink({ className = '', size = 'md' }: { className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <Skeleton className={`skeleton-button ${className}`} />;
  return (
    <ButtonLink href={user ? '/dashboard' : '/signup?intent=create'} size={size} icon="arrow-up-right" className={className}>
      Create Your Website
    </ButtonLink>
  );
}
