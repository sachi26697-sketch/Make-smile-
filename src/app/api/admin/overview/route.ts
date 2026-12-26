import { noStoreJson, routeErrorResponse } from '@/server/http';
import { getAdminOverview } from '@/server/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return noStoreJson(await getAdminOverview());
  } catch (error) {
    return routeErrorResponse(error);
  }
}
