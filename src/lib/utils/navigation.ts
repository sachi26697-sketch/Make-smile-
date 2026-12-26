export function safeNextPath(value: string | null | undefined, fallback = '/dashboard'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return fallback;
  }
  return value;
}

export function isInternalAnchor(href: string): boolean {
  return href.startsWith('#') || href.startsWith('/#');
}
