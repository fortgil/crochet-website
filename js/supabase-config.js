// ===============================================
//  TWIZIE | ROSETTE CROCHET — SUPABASE CONFIG
// ===============================================

const SUPABASE_URL = 'https://teggqbhbctspkbmyjkmc.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable__lS-wXrYAZg8V6pcQzC7iA_s-A6WJpc';

let supabaseClient = null;

function getSupabaseClient() {
  if (supabaseClient) return supabaseClient;
  
  const sdk = (typeof window !== 'undefined' && window.supabase) 
    || (typeof supabase !== 'undefined' ? supabase : null);

  if (sdk && typeof sdk.createClient === 'function') {
    try {
      supabaseClient = sdk.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      window.supabaseClient = supabaseClient;
      return supabaseClient;
    } catch (e) {
      console.warn('[Supabase Config] Initialization error:', e);
    }
  }
  return null;
}

// Initial attempt
getSupabaseClient();
