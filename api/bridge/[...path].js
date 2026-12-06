const ALLOWED = new Set(['health', 'messages/events', 'translate', 'recognize']);

module.exports = async function bridgeProxy(req, res) {
  const route = Array.isArray(req.query.path) ? req.query.path.join('/') : String(req.query.path || '');
  if (!ALLOWED.has(route)) return res.status(404).json({ error: 'Not found.' });
  if ((route === 'health' || route === 'messages/events') && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  if (['translate', 'recognize'].includes(route) && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const base = String(process.env.INNOVATEX_BRIDGE_URL || '').replace(/\/+$/, '');
  const secret = process.env.INNOVATEX_BRIDGE_SECRET || '';
  if (!base || !secret) return res.status(503).json({ error: 'The demo AI bridge is not configured.' });

  const controller = new AbortController();
  res.on('close', () => controller.abort());
  try {
    const headers = { 'X-Bridge-Token': secret, 'Cache-Control': 'no-store' };
    const clientIp = req.headers['x-forwarded-for'];
    if (clientIp) headers['X-InnovateX-Client-IP'] = String(clientIp).split(',')[0].trim();
    let body;
    if (req.method === 'POST') {
      headers['Content-Type'] = 'application/json';
      body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
      if (body.length > 50000) return res.status(413).json({ error: 'Request body is too large.' });
    }
    const upstream = await fetch(`${base}/${route}`, {
      method: req.method,
      headers,
      body,
      signal: controller.signal,
      cache: 'no-store'
    });

    if (route === 'messages/events') {
      res.statusCode = upstream.status;
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
      if (!upstream.body) return res.end();
      const reader = upstream.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!res.write(Buffer.from(value))) await new Promise(resolve => res.once('drain', resolve));
      }
      return res.end();
    }

    res.statusCode = upstream.status;
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(await upstream.text());
  } catch (error) {
    if (res.writableEnded || res.destroyed) return;
    return res.status(502).json({ error: 'The local demo AI bridge is unavailable.' });
  }
};

module.exports.config = { maxDuration: 300 };
