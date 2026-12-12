import { type NextRequest } from 'next/server';
import { parseYouTubeUrl } from '@/lib/youtube';

export async function GET(request: NextRequest) {
  const video = parseYouTubeUrl(request.nextUrl.searchParams.get('url') || '');
  if (!video)
    return Response.json({ error: 'Paste a valid YouTube video or Shorts link.' }, { status: 400 });
  try {
    const endpoint = new URL('https://www.youtube.com/oembed');
    endpoint.searchParams.set('url', `https://www.youtube.com/watch?v=${video.id}`);
    endpoint.searchParams.set('format', 'json');
    const response = await fetch(endpoint, {
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 3600 },
    });
    if (!response.ok)
      return Response.json(
        { error: 'YouTube could not load this video. It may be private or unavailable.' },
        { status: 422 },
      );
    const metadata = await response.json();
    if (typeof metadata.title !== 'string' || !metadata.title.trim())
      return Response.json(
        { error: 'YouTube returned incomplete video information.' },
        { status: 502 },
      );
    return Response.json({
      ...video,
      title: metadata.title.slice(0, 180),
      channel: typeof metadata.author_name === 'string' ? metadata.author_name.slice(0, 100) : '',
    });
  } catch {
    return Response.json(
      { error: 'YouTube took too long to respond. Please try again.' },
      { status: 502 },
    );
  }
}
