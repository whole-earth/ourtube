import { clients, cors, json } from '../_shared/auth.ts';
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const { admin, user } = await clients(req);
    const body = await req.json();
    if (body.confirmation !== 'DELETE') return json({ error: 'Type DELETE to confirm.' }, 400);
    // The target is always the verified caller. No client-supplied user ID is used.
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;
    return json({ deleted: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Deletion failed';
    return json({ error: message }, message === 'Unauthorized' ? 401 : 400);
  }
});
