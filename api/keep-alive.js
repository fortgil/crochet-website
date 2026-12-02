const https = require('https');

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://teggqbhbctspkbmyjkmc.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable__lS-wXrYAZg8V6pcQzC7iA_s-A6WJpc';

/**
 * Lightweight ping to query 1 row from the Supabase products table
 * so the free-tier database stays active and is not paused after 7 days.
 */
function pingSupabase() {
  return new Promise((resolve, reject) => {
    const endpoint = new URL('/rest/v1/products?select=id&limit=1', SUPABASE_URL);

    const req = https.request(
      endpoint,
      {
        method: 'GET',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          Accept: 'application/json'
        }
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          resolve({ status: res.statusCode, body });
        });
      }
    );

    req.on('error', reject);
    req.setTimeout(10000, () => {
      req.destroy(new Error('Supabase ping timed out'));
    });
    req.end();
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  try {
    const result = await pingSupabase();

    if (result.status >= 200 && result.status < 300) {
      return res.status(200).json({
        ok: true,
        message: 'Supabase keep-alive query succeeded',
        timestamp: new Date().toISOString()
      });
    }

    return res.status(502).json({
      ok: false,
      status: result.status,
      error: result.body
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message
    });
  }
};
