export const templatePlaceholder = '/images/template-placeholder.svg';

const localImagePath = /^\/images\/[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const uploadedImagePath = /^template-previews\/templates\/[A-Za-z0-9-]+\/[A-Za-z0-9-]+[.](?:jpg|png|webp)$/;

/** Only the two preview path forms emitted by the app are accepted. */
export function isTemplatePreviewPath(value: unknown): value is string {
  if (typeof value !== 'string' || value.split('/').includes('..')) return false;
  return localImagePath.test(value) || uploadedImagePath.test(value);
}

/** Resolve a validated path; never turn a database string into an arbitrary URL. */
export function templatePreviewUrl(
  value: unknown,
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string {
  if (!isTemplatePreviewPath(value)) return templatePlaceholder;
  if (!value.startsWith('template-previews/')) return value;
  const base = supabaseUrl?.replace(/\/$/, '');
  return base ? `${base}/storage/v1/object/public/${value}` : templatePlaceholder;
}
