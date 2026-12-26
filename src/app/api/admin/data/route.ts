import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/server/authz';
import { getAdminResource, parseAdminResourceQuery } from '@/server/admin-resources';
import { HttpError, noStoreJson, routeErrorResponse } from '@/server/http';
import { createSupabaseServiceClient } from '@/server/supabase/service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const service = createSupabaseServiceClient();
    if (!service) throw new HttpError(503, 'Privileged administration is not configured');
    const { resource, query } = parseAdminResourceQuery(request.nextUrl.searchParams);
    return noStoreJson(await getAdminResource(service, resource, query));
  } catch (error) {
    return routeErrorResponse(error);
  }
}
