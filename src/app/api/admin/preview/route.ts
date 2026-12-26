import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/server/authz';
import { assertSameOrigin, HttpError, noStoreJson, routeErrorResponse } from '@/server/http';
import { createSupabaseServiceClient } from '@/server/supabase/service';

const maxBytes = 5 * 1024 * 1024;
type ImageType = 'image/jpeg' | 'image/png' | 'image/webp';

function sniffImage(bytes: Uint8Array): ImageType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return 'image/png';
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();
    const service = createSupabaseServiceClient();
    if (!service) throw new HttpError(503, 'Privileged administration is not configured');
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new HttpError(400, 'Choose an image to upload');
    }
    const file = form.get('file');
    if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') throw new HttpError(400, 'Choose an image to upload');
    if (file.size < 1 || file.size > maxBytes) throw new HttpError(400, 'Preview images must be between 1 byte and 5 MB');
    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = sniffImage(new Uint8Array(buffer));
    if (!detected || file.type !== detected) throw new HttpError(400, 'Use a valid JPEG, PNG, or WebP image');
    const extension = detected === 'image/jpeg' ? 'jpg' : detected === 'image/png' ? 'png' : 'webp';
    const storagePath = `templates/${crypto.randomUUID()}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await service.storage.from('template-previews').upload(storagePath, buffer, {
      contentType: detected,
      upsert: false,
    });
    if (uploadError) throw new HttpError(503, 'The preview could not be uploaded');
    const { data: publicData } = service.storage.from('template-previews').getPublicUrl(storagePath);
    const thumbnailPath = `template-previews/${storagePath}`;
    const { error: auditError } = await service.from('admin_audit_logs').insert({
      actor_id: admin.id,
      action: 'template_preview_uploaded', entity_type: 'template_preview', entity_id: storagePath,
      metadata: { thumbnailPath },
    });
    if (auditError) {
      await service.storage.from('template-previews').remove([storagePath]);
      throw new HttpError(503, 'The preview audit could not be saved');
    }
    return noStoreJson({ ok: true, thumbnailPath, previewUrl: publicData.publicUrl }, { status: 201 });
  } catch (error) {
    return routeErrorResponse(error);
  }
}
