/** Accept only explicit YouTube hosts; never fetch an arbitrary submitted URL. */
export function parseYouTubeUrl(input: string): { id: string; start: number } | null {
  try {
    const url = new URL(input.trim());
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    const parts = url.pathname.split('/').filter(Boolean);
    let id: string | null = null;
    if (host === 'youtu.be') id = parts[0];
    else if (
      ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host)
    ) {
      if (url.pathname === '/watch') id = url.searchParams.get('v');
      else if (['shorts', 'embed', 'live'].includes(parts[0])) id = parts[1];
    }
    if (!id || !/^[a-zA-Z0-9_-]{11}$/.test(id)) return null;
    const raw = url.searchParams.get('t') || url.searchParams.get('start') || '0';
    const match = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
    const seconds = /^\d+$/.test(raw)
      ? Number(raw)
      : match
        ? Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0)
        : 0;
    return { id, start: Math.min(86400, Math.max(0, seconds)) };
  } catch {
    return null;
  }
}
