export function Skeleton({ className = '' }: { className?: string }) {
  return <span className={`skeleton ${className}`} aria-hidden="true" />;
}

export function TemplateCardSkeleton() {
  return (
    <div className="template-card-skeleton" aria-label="Loading template preview">
      <Skeleton className="skeleton-image" />
      <div className="skeleton-copy">
        <Skeleton className="skeleton-label" />
        <Skeleton className="skeleton-title" />
        <Skeleton className="skeleton-text" />
        <Skeleton className="skeleton-text short" />
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="page-skeleton" aria-label="Loading MAKE SMILE">
      <div className="page-skeleton-nav"><Skeleton className="skeleton-logo" /><Skeleton className="skeleton-nav" /></div>
      <div className="page-skeleton-hero">
        <div><Skeleton className="skeleton-label" /><Skeleton className="skeleton-hero-title" /><Skeleton className="skeleton-text" /><Skeleton className="skeleton-button" /></div>
        <Skeleton className="skeleton-hero-image" />
      </div>
      <div className="page-skeleton-grid"><TemplateCardSkeleton /><TemplateCardSkeleton /><TemplateCardSkeleton /></div>
    </div>
  );
}
