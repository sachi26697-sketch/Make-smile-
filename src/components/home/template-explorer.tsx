'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { homepageContent } from '@/lib/content/homepage';
import { templateCategories, type TemplateCategoryOption, type TemplateSummary } from '@/lib/templates/types';
import { Icon, type IconName } from '@/components/ui/icon';
import { TemplateCard } from './template-card';

export function TemplateExplorer({ templates, categories = templateCategories }: { templates: TemplateSummary[]; categories?: readonly TemplateCategoryOption[] }) {
  const [category, setCategory] = useState('all');
  const visibleTemplates = useMemo(() => category === 'all' ? templates : templates.filter((template) => template.category === category), [category, templates]);
  const activeCategory = categories.find((item) => item.id === category);

  function chooseCategory(id: string) {
    setCategory(id);
    document.getElementById('templates')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  return (
    <>
      <section id="categories" className="section category-section">
        <div className="site-container">
          <div className="section-heading category-heading">
            <div><p className="eyebrow">{homepageContent.categories.eyebrow}</p><h2>{homepageContent.categories.title}</h2></div>
            <p>{homepageContent.categories.description}</p>
          </div>
          <div className="category-list" aria-label="Template categories">
            <button type="button" className={`category-chip ${category === 'all' ? 'selected' : ''}`} aria-pressed={category === 'all'} onClick={() => chooseCategory('all')}>
              <span className="category-chip-icon"><Icon name="sparkles" /></span><span>All moments</span><span className="category-count">{templates.length}</span>
            </button>
            {categories.map((item) => {
              const count = templates.filter((template) => template.category === item.id).length;
              return (
                <button key={item.id} type="button" className={`category-chip ${category === item.id ? 'selected' : ''} ${count === 0 ? 'category-soon' : ''}`} aria-pressed={category === item.id} onClick={() => chooseCategory(item.id)}>
                  <span className="category-chip-icon"><Icon name={item.icon as IconName} /></span><span>{item.label}</span><span className="category-count">{count > 0 ? count : 'Soon'}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
      <section id="templates" className="section gallery-section">
        <div className="site-container">
          <div className="section-heading gallery-heading">
            <div><p className="eyebrow">{homepageContent.gallery.eyebrow}</p><h2>{homepageContent.gallery.title}</h2></div>
            <div className="gallery-heading-aside"><p>{homepageContent.gallery.description}</p><Link href="/templates" className="text-link">Open the full marketplace <Icon name="arrow-right" /></Link></div>
          </div>
          <div className="gallery-status" aria-live="polite">
            {activeCategory ? <span>Showing <strong>{activeCategory.label}</strong></span> : <span>All occasions</span>}
            <span>{visibleTemplates.length} {visibleTemplates.length === 1 ? 'experience' : 'experiences'}</span>
          </div>
          {visibleTemplates.length > 0 ? (
            <div className="template-grid" key={category}>
              {visibleTemplates.map((template, index) => <TemplateCard key={template.id} template={template} index={index} />)}
            </div>
          ) : (
            <div className="empty-gallery">
              <span><Icon name="sparkles" /></span>
              <h3>This feeling is waiting for its first template.</h3>
              <p>There are no demos in {activeCategory?.label ?? 'this category'} yet. Try another category or explore all moments.</p>
              <button type="button" className="button button-secondary" onClick={() => chooseCategory('all')}>Show all templates <Icon name="arrow-right" /></button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
