import { HttpError } from '@/server/http';
import { createSupabaseServiceClient } from '@/server/supabase/service';

type ServiceClient = NonNullable<ReturnType<typeof createSupabaseServiceClient>>;
type DeletionClaim = { id: string; projectId: string; userId: string; attempts: number };
type AccountRequest = { id: string; user_id: string; status: string };

function serviceClient() {
  const service = createSupabaseServiceClient();
  if (!service) throw new HttpError(503, 'Privileged lifecycle storage is not configured');
  return service;
}

async function failJob(service: ServiceClient, jobId: string, message: string) {
  const { error } = await service.rpc('record_deletion_failure', { p_job_id: jobId, p_error: message });
  if (error) throw new HttpError(503, 'Deletion failure could not be recorded');
}

async function deleteProject(service: ServiceClient, claim: DeletionClaim) {
  const { data: assets, error: assetsError } = await service
    .from('project_assets')
    .select('storage_path')
    .eq('project_id', claim.projectId);
  if (assetsError) throw new HttpError(503, 'Asset metadata could not be read');
  const paths = [...new Set((assets ?? []).map((asset) => asset.storage_path as string))];
  if (paths.length) {
    const { error } = await service.storage.from('project-assets').remove(paths);
    if (error) throw new HttpError(503, 'Storage cleanup failed');
  }
  const { data: marked, error: markError } = await service.rpc('mark_deletion_rows', { p_job_id: claim.id });
  if (markError || marked !== true) throw new HttpError(503, 'Media cleanup could not be marked complete');
  const { data: finalized, error: finalizeError } = await service.rpc('finalize_project_deletion', { p_job_id: claim.id });
  if (finalizeError || finalized !== true) throw new HttpError(503, 'Project row cleanup failed');
}

async function listStorageFiles(service: ServiceClient, bucket: string, prefix: string): Promise<string[]> {
  const files: string[] = [];
  async function walk(path: string, depth: number) {
    if (depth > 10) throw new HttpError(503, 'Storage folder nesting is too deep');
    for (let offset = 0; ; offset += 1_000) {
      const { data, error } = await service.storage.from(bucket).list(path, { limit: 1_000, offset });
      if (error) throw new HttpError(503, 'Storage ownership could not be checked');
      const entries = data ?? [];
      for (const entry of entries) {
        const child = path ? `${path}/${entry.name}` : entry.name;
        if (entry.id === null) await walk(child, depth + 1);
        else files.push(child);
      }
      if (entries.length < 1_000) break;
    }
  }
  await walk(prefix, 0);
  return files;
}

async function removeUserStorage(service: ServiceClient, userId: string) {
  // Only buckets owned by this application are touched. Payment records and
  // provider-retained backups are deliberately not represented as erased.
  for (const bucket of ['project-assets', 'published-assets']) {
    const files = await listStorageFiles(service, bucket, userId);
    for (let index = 0; index < files.length; index += 100) {
      const { error } = await service.storage.from(bucket).remove(files.slice(index, index + 100));
      if (error) throw new HttpError(503, 'Account Storage cleanup failed');
    }
  }
}

function isAuthNotFound(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { status?: number; code?: string };
  return candidate.status === 404 || candidate.code === 'user_not_found';
}

export async function runLifecycleCleanup() {
  const service = serviceClient();
  const stats = { expired: 0, deleted: 0, failed: 0, accounts: 0 };
  const now = new Date().toISOString();

  const [dueEntitlements, dueProjects] = await Promise.all([
    service.from('access_entitlements').select('project_id').eq('status', 'active').lte('expires_at', now),
    service.from('user_projects').select('id').lte('access_expires_at', now),
  ]);
  if (dueEntitlements.error || dueProjects.error) throw new HttpError(503, 'Expiry candidates could not be read');
  const projectIds = new Set<string>([
    ...(dueEntitlements.data ?? []).map((row) => row.project_id as string),
    ...(dueProjects.data ?? []).map((row) => row.id as string),
  ]);
  for (const projectId of projectIds) {
    const { data, error } = await service.rpc('expire_project_if_due', { p_project_id: projectId });
    if (error) stats.failed += 1;
    else if (data === true) stats.expired += 1;
  }

  const { data: jobs, error: jobsError } = await service
    .from('deletion_jobs')
    .select('id')
    .in('status', ['pending', 'failed', 'claimed', 'deleting_media', 'deleting_rows'])
    .order('requested_at', { ascending: true })
    .limit(100);
  if (jobsError) throw new HttpError(503, 'Deletion jobs could not be read');
  for (const job of jobs ?? []) {
    const { data: claimed, error: claimError } = await service.rpc('claim_deletion_job', { p_job_id: job.id });
    if (claimError) { stats.failed += 1; continue; }
    if (!claimed) continue;
    const claim = claimed as DeletionClaim;
    try {
      await deleteProject(service, claim);
      stats.deleted += 1;
    } catch {
      stats.failed += 1;
      try { await failJob(service, claim.id, 'Storage or row cleanup failed; retry scheduled'); } catch { /* retain the claimed job for stale recovery */ }
    }
  }

  const { data: requests, error: requestsError } = await service
    .from('account_deletion_requests')
    .select('id, user_id, status')
    .in('status', ['requested', 'processing', 'failed'])
    .limit(50);
  if (requestsError) throw new HttpError(503, 'Account deletion requests could not be read');
  for (const request of (requests ?? []) as AccountRequest[]) {
    const { data: openJobs, error: openJobsError } = await service
      .from('deletion_jobs')
      .select('id')
      .eq('user_id', request.user_id)
      .neq('status', 'completed');
    if (openJobsError) { stats.failed += 1; continue; }
    // Never remove Auth while project data or a retryable job still exists.
    if ((openJobs ?? []).length > 0) continue;
    try {
      await removeUserStorage(service, request.user_id);
      const { error: authError } = await service.auth.admin.deleteUser(request.user_id);
      if (authError && !isAuthNotFound(authError)) throw new HttpError(503, 'Auth deletion failed');
      const { error: updateError } = await service.from('account_deletion_requests').update({
        status: 'completed', completed_at: new Date().toISOString(), last_error: null, updated_at: new Date().toISOString(),
      }).eq('id', request.id);
      if (updateError) throw new HttpError(503, 'Account deletion could not be marked complete');
      stats.accounts += 1;
    } catch {
      stats.failed += 1;
      await service.from('account_deletion_requests').update({
        status: 'failed', last_error: 'Storage or Auth cleanup failed; retry scheduled', updated_at: new Date().toISOString(),
      }).eq('id', request.id);
    }
  }
  return stats;
}
