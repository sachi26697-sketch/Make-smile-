'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ButtonLink } from '@/components/ui/button-link';
import { useReveal } from '@/components/motion/reveal';
import type { TemplateSummary } from '@/lib/templates/types';

export function TemplateCard({ template, index = 0, featured = false }: { template: TemplateSummary; index?: number; featured?: boolean }) {
  const { ref, visibilityClass, style } = useReveal<HTMLElement>(index * 0.055);
  const detailsRoute = `/templates/${template.slug}`;
  return (
    <article ref={ref} data-template-slug={template.slug} className={`template-card reveal ${visibilityClass} ${featured || template.featured ? 'template-card-featured' : ''}`.trim()} style={style}>
      <Link href={detailsRoute} className="template-image-link" aria-label={`View ${template.name} details`}>
        <Image src={template.previewImagePath} alt={template.previewImageAlt} fill sizes="(max-width: 640px) 90vw, (max-width: 1100px) 45vw, 31vw" />
        <span className="template-image-shade" />
        <span className="template-category">{template.categoryLabel}</span>
        {template.featured ? <span className="template-featured-badge">Featured</span> : null}
        <span className="template-play"><span className="sr-only">View details</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 9 6-9 6V6Z" fill="currentColor" /></svg></span>
      </Link>
      <div className="template-card-copy">
        <div className="template-card-kicker"><span className="template-dot" style={{ background: template.accent }} />{template.categoryLabel}</div>
        <h3><Link href={detailsRoute}>{template.name}</Link></h3>
        <p>{template.shortDescription}</p>
        <div className="template-card-actions">
          <ButtonLink href={template.demoRoute} variant="secondary" size="sm" icon="play">Preview Demo</ButtonLink>
          <ButtonLink href={detailsRoute} variant="ghost" size="sm" icon="arrow-right">Details</ButtonLink>
        </div>
      </div>
    </article>
  );
}
