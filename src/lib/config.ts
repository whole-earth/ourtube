// Both values are public in an installed client. Never provide a fallback project.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const project = url && key?.startsWith('sb_publishable_') ? { url, key } : null;
