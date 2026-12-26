'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getPublishedTemplates } from '@/lib/templates/registry';
import { Icon } from '@/components/ui/icon';

type ProjectTemplateOption = { slug: string; name: string };

export function ProjectCreator({ templates: providedTemplates }: { templates?: ProjectTemplateOption[] } = {}) {
  const router = useRouter();
  const templates = providedTemplates ?? getPublishedTemplates();
  const [templateSlug, setTemplateSlug] = useState(templates[0]?.slug ?? '');
  const [title, setTitle] = useState('My latest memory');
  const [status, setStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function createProject(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setStatus('');
    try {
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateSlug, title }),
      });
      const payload = await response.json().catch(() => null) as { error?: string; project?: { id: string } } | null;
      if (!response.ok || !payload?.project) throw new Error(payload?.error ?? 'Could not create the project');
      router.push(`/dashboard/projects/${payload.project.id}/edit`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not create the project');
      setSubmitting(false);
    }
  }

  return (
    <form className="project-creator" onSubmit={createProject}>
      <div><p className="eyebrow">Start something personal</p><h2>Create a private draft</h2><p>Choose a template. Editing stays locked until a verified, unexpired entitlement is present.</p></div>
      <label>Project title<input value={title} maxLength={120} required onChange={(event) => setTitle(event.target.value)} /></label>
      <label>Template<select value={templateSlug} onChange={(event) => setTemplateSlug(event.target.value)}>{templates.map((template) => <option key={template.slug} value={template.slug}>{template.name}</option>)}</select></label>
      <button type="submit" className="button button-primary" disabled={submitting || !templateSlug}>{submitting ? 'Creating…' : 'Create draft'}<Icon name="arrow-right" /></button>
      {status ? <p className="form-error" role="alert">{status}</p> : null}
    </form>
  );
}
