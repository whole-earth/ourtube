import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { project } from './config';

let client: SupabaseClient | undefined;
export function getSupabase() {
  if (!project) return null;
  client ??= createClient(project.url, project.key);
  return client;
}
