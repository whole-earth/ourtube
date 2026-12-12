import { clients, cors, json } from '../_shared/auth.ts';
function videoId(value: string) {
  try {
    const u = new URL(value);
    if (
      u.protocol !== 'https:' ||
      !['www.youtube.com', 'youtube.com', 'youtu.be'].includes(u.hostname)
    )
      return null;
    const id =
      u.hostname === 'youtu.be'
        ? u.pathname.slice(1)
        : u.searchParams.get('v') ||
          (u.pathname.startsWith('/shorts/') ? u.pathname.split('/')[2] : '');
    return /^[\w-]{11}$/.test(id || '') ? id : null;
  } catch {
    return null;
  }
}
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const { db, admin, user } = await clients(req);
    const { data: me, error: meError } = await db
      .from('profiles')
      .select('share_history,ai_recommendations')
      .eq('id', user.id)
      .single();
    if (meError) throw meError;
    if (!me.share_history || !me.ai_recommendations)
      return json({ generated: 0, reason: 'consent_required' });
    // Recommendation generation is explicitly configured by each operator.
    const key = Deno.env.get('OPENAI_API_KEY');
    const instructions = Deno.env.get('WATCH_PARTY_INSTRUCTIONS')?.trim();
    if (!key || !instructions) return json({ generated: 0, reason: 'not_configured' });
    const { data: friends, error: friendsError } = await db
      .from('friendships')
      .select('*')
      .eq('status', 'accepted')
      .order('created_at')
      .limit(50);
    if (friendsError) throw friendsError;
    let generated = 0;
    for (const friendship of friends || []) {
      const friendId =
        friendship.requester_id === user.id ? friendship.addressee_id : friendship.requester_id;
      const { data: friend } = await db
        .from('profiles')
        .select('share_history,ai_recommendations')
        .eq('id', friendId)
        .single();
      if (!friend?.share_history || !friend.ai_recommendations) continue;
      const { data: overlap, error: overlapError } = await db.rpc('get_watch_overlap', {
        friend_id: friendId,
      });
      if (overlapError) throw overlapError;
      if (!overlap?.length) continue;
      const day = new Date().toISOString().slice(0, 10);
      const { error: claim } = await admin
        .from('watch_party_jobs')
        .insert({ friendship_id: friendship.id, day });
      if (claim?.code === '23505') continue;
      if (claim) throw claim;
      // One pair per request limits latency. The next visit can process another pair.
      const shared = overlap
        .slice(0, 12)
        .map((v: { title: string; channel: string; youtube_id: string }) => ({
          title: v.title,
          channel: v.channel,
          id: v.youtube_id,
        }));
      const response = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(90000),
        body: JSON.stringify({
          model: Deno.env.get('OPENAI_MODEL') || 'gpt-5-mini',
          store: false,
          reasoning: { effort: 'low' },
          max_output_tokens: 2200,
          tools: [
            {
              type: 'web_search',
              filters: { allowed_domains: ['youtube.com', 'youtu.be'] },
              search_context_size: 'low',
            },
          ],
          tool_choice: 'required',
          include: ['web_search_call.action.sources'],
          instructions,
          input: JSON.stringify({ shared_videos: shared }),
          text: {
            format: {
              type: 'json_schema',
              name: 'watch_party',
              strict: true,
              schema: {
                type: 'object',
                properties: { url: { type: 'string' }, reason: { type: 'string' } },
                required: ['url', 'reason'],
                additionalProperties: false,
              },
            },
          },
        }),
      });
      if (!response.ok) {
        console.error('Watch Party provider HTTP', response.status);
        return json({ error: 'Recommendation service unavailable. Please try tomorrow.' }, 502);
      }
      const output = await response.json();
      const text = output.output
        ?.filter((item: { type: string }) => item.type === 'message')
        .flatMap((item: { content: { type: string; text?: string }[] }) => item.content || [])
        .filter((item: { type: string }) => item.type === 'output_text')
        .map((item: { text: string }) => item.text)
        .join('');
      const suggestion = JSON.parse(text || '{}');
      const id = videoId(String(suggestion.url || ''));
      const sources =
        output.output
          ?.filter((item: { type: string }) => item.type === 'web_search_call')
          .flatMap(
            (item: { action?: { sources?: { url: string }[] } }) => item.action?.sources || [],
          ) || [];
      if (
        !id ||
        shared.some((v: { id: string }) => v.id === id) ||
        !sources.some((source: { url: string }) => videoId(source.url) === id) ||
        typeof suggestion.reason !== 'string' ||
        !suggestion.reason.trim()
      )
        return json({ generated: 0, reason: 'no_verified_recommendation' });
      const canonical = `https://www.youtube.com/watch?v=${id}`;
      const metadata = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(canonical)}&format=json`,
        { signal: AbortSignal.timeout(8000) },
      );
      if (!metadata.ok) return json({ generated: 0, reason: 'video_unavailable' });
      const video = await metadata.json();
      if (typeof video.title !== 'string' || !video.title.trim())
        return json({ generated: 0, reason: 'video_unavailable' });
      // Recheck membership and both permissions after the network request before publishing.
      const { data: stillFriends } = await db
        .from('friendships')
        .select('id')
        .eq('id', friendship.id)
        .eq('status', 'accepted')
        .maybeSingle();
      const { data: permissions } = await db
        .from('profiles')
        .select('id,share_history,ai_recommendations')
        .in('id', [user.id, friendId]);
      if (
        !stillFriends ||
        permissions?.length !== 2 ||
        permissions.some((p) => !p.share_history || !p.ai_recommendations)
      )
        return json({ generated: 0, reason: 'consent_changed' });
      const { error: saveError } = await admin.from('watch_parties').insert({
        friendship_id: friendship.id,
        youtube_id: id,
        title: video.title.slice(0, 180),
        reason: suggestion.reason.slice(0, 1000),
        source_url: canonical,
      });
      if (saveError) throw saveError;
      generated++;
      break;
    }
    return json({ generated });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Recommendation failed';
    console.error(
      'Watch Party failed',
      message === 'Unauthorized' ? 'unauthorized' : 'request failed',
    );
    return json(
      { error: message === 'Unauthorized' ? message : 'Could not generate a recommendation.' },
      message === 'Unauthorized' ? 401 : 500,
    );
  }
});
