
const SUPABASE_URL = "https://zdozdjzmvsqgawdljwel.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_FcbSIL49ypYOnleQmBaykQ_UhLAld1W";

if (!window.supabase) {
  console.error("Supabase wurde nicht geladen.");
} else {
  window.chatSpaceSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
  );
}
