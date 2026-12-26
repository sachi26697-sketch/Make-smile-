import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { getDefaultEditorSettings } from '@/lib/editor/model';
import { validateEditorTitle } from '@/lib/editor/model';
import { getPublicTemplateBySlug } from '@/server/template-catalog';
import { requireUser } from '@/server/authz';
import { assertSameOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { createSupabaseServerClient } from '@/server/supabase/server';

export async function GET() {
  try {
    const user = await requireUser();
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new HttpError(503, 'Authentication is not configured');
    const { data, error } = await supabase
      .from('user_projects')
      .select('id, title, status, updated_at, access_expires_at, template:templates(slug, name)')
      .eq('owner_id', user.id)
      .order('updated_at', { ascending: false });
    if (error) throw new HttpError(503, 'Project access is unavailable');
    const projects = (data ?? []).map((project) => ({
      ...project,
      template: Array.isArray(project.template) ? project.template[0] ?? null : project.template,
    }));
    return noStoreJson({ projects });
  } catch (error) {
    return routeErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const body = z.object({ templateSlug: z.string().min(1), title: z.string() }).strict().parse(
      await readJsonBody(request, 4_096),
    );
    const title = validateEditorTitle(body.title);
    if (!title.success) throw new HttpError(400, title.error.issues[0]?.message ?? 'Invalid project title');
    const template = await getPublicTemplateBySlug(body.templateSlug);
    if (!template) throw new HttpError(400, 'Choose an available template');
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new HttpError(503, 'Authentication is not configured');
    const { data: projectId, error } = await supabase.rpc('create_editor_project', {
      p_template_slug: template.slug,
      p_title: title.data,
      p_content: template.demoContent,
      p_settings: getDefaultEditorSettings(template),
    });
    if (error || typeof projectId !== 'string') {
      throw new HttpError(503, 'Project creation is unavailable. Please try again.');
    }
    return noStoreJson({ project: { id: projectId, title: title.data, templateSlug: template.slug } }, { status: 201 });
  } catch (error) {
    return routeErrorResponse(error);
  }
}
