import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hmhrrtdkysvj.supabase.co";
// Prefer service role key on server side for full database permissions without RLS blocks
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_M7yxxFOeAyQXX8NPt3otMA_q7r6Z0Zz";

export const supabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false },
    })
  : null;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);
