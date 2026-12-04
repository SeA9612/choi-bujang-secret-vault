import { createClient } from '@supabase/supabase-js';

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return response.status(500).json({ error: 'SERVER_NOT_CONFIGURED' });
  try {
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.from('notes').select('id,title,body')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true });
    if (error || !Array.isArray(data)) return response.status(502).json({ error: 'UPSTREAM_ERROR' });
    return response.status(200).json({
      notes: data.map(({ id, title, body }) => ({ id, title, body })),
    });
  } catch {
    return response.status(502).json({ error: 'UPSTREAM_ERROR' });
  }
}
