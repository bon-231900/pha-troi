// ==============================================================================
// PHÁ TRỜI (PHATROI.COM) - UNIFIED API BASE URL RESOLVER
// Routes production traffic through same-origin /api (Cloudflare Worker custom
// route phatroi.com/api/*) and keeps phatroi.com/api as canonical fallback for
// local dev and GitHub Pages previews (never exposes personal *.workers.dev).
// ==============================================================================

const PRODUCTION_API_BASE = 'https://phatroi.com/api';

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname.toLowerCase();
    if (hostname === 'phatroi.com' || hostname === 'www.phatroi.com') {
      return '/api';
    }
  }
  return PRODUCTION_API_BASE;
}
