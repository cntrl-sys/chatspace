
const SUPABASE_URL = "https://zdozdjzmvsqgawdljwel.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_FcbSIL49ypYOnleQmBaykQ_UhLAld1W";

if (!window.supabase) {
  console.error("Supabase JavaScript wurde nicht geladen.");
} else if (
  !SUPABASE_URL.startsWith("https://") ||
  !SUPABASE_PUBLISHABLE_KEY.startsWith("sb_publishable_")
) {
  console.error("Supabase URL oder Publishable Key ist ungültig.");
} else {
  window.chatSpaceSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );
}
