import { ZodError } from 'zod';
import { NextResponse, type NextRequest } from 'next/server';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'HttpError';
  }
}

export function noStoreJson(body: unknown, init: ResponseInit = {}) {
  const response = NextResponse.json(body, init);
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  response.headers.set('Pragma', 'no-cache');
  response.headers.set('Expires', '0');
  return response;
}

function forwardedProtocol(request: NextRequest) {
  const value = request.headers.get('x-forwarded-proto')?.split(',')[0].trim().toLowerCase();
  return value === 'http' || value === 'https' ? value : null;
}

/**
 * Derive the origin from the actual Host header, never from a client-supplied
 * X-Forwarded-Host value. A reverse proxy can supply a trusted protocol header;
 * the host remains the browser's connection target and cannot be set by fetch.
 */
export function getRequestOrigin(request: NextRequest) {
  const host = request.headers.get('host')?.trim();
  if (host) {
    const protocol = forwardedProtocol(request) ?? request.nextUrl.protocol.replace(':', '');
    const url = new URL(`${protocol}://${host}`);
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new HttpError(403, 'Invalid request origin');
    }
    return url.origin;
  }
  if (process.env.NEXT_PUBLIC_APP_URL) return new URL(process.env.NEXT_PUBLIC_APP_URL).origin;
  return request.nextUrl.origin;
}

/** Cookie-authenticated mutations require a same-origin browser request. */
export function assertSameOrigin(request: NextRequest) {
  const originHeader = request.headers.get('origin');
  if (!originHeader) throw new HttpError(403, 'Invalid request origin');
  let origin: string;
  try {
    const parsed = new URL(originHeader);
    if (parsed.origin !== originHeader) throw new Error('Non-canonical origin');
    origin = parsed.origin;
  } catch {
    throw new HttpError(403, 'Invalid request origin');
  }
  if (origin !== getRequestOrigin(request)) throw new HttpError(403, 'Invalid request origin');
}

export async function readJsonBody(request: NextRequest, maxBytes = 16_384) {
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) throw new HttpError(413, 'Request body is too large');
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
}

export function routeErrorResponse(error: unknown) {
  if (error instanceof HttpError) return noStoreJson({ error: error.message }, { status: error.status });
  if (error instanceof ZodError) {
    return noStoreJson({ error: 'Please check the submitted fields and try again.' }, { status: 400 });
  }
  // Do not log or return provider error messages: they can contain credentials
  // or private account details.
  console.error('Request failed', error instanceof Error ? error.name : 'UnknownError');
  return noStoreJson({ error: 'Something went wrong. Please try again.' }, { status: 500 });
}
