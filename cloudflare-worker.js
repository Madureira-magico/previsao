// Cloudflare Worker: entrega os vídeos guardados no R2 só para quem tem a chave.
// No painel do Worker: ligue o bucket R2 com o nome VIDEOS e crie a variável secreta CHAVE.
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Range, Content-Type',
                   'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
                   'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges' };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });

    // Envio guardado (data e carta mandadas antes do telão abrir)
    if (url.pathname === '/pendente') {
      const j = { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
      const atual = await env.VIDEOS.get('pendente.json');
      let cur = atual ? await atual.json() : {};
      if (req.method === 'POST') {
        let b = {};
        try { b = JSON.parse(await req.text()); } catch (e) {}
        const agora = Date.now();
        if (typeof b.data === 'string' && b.data.length <= 6) { cur.data = b.data; cur.td = agora; }
        if (typeof b.carta === 'string' && /^[\w]{1,16}$/.test(b.carta)) { cur.carta = b.carta; cur.tc = agora; }
        await env.VIDEOS.put('pendente.json', JSON.stringify(cur));
      }
      return new Response(JSON.stringify(cur), { headers: j });
    }
    if (url.searchParams.get('k') !== env.CHAVE) return new Response('Não encontrado', { status: 404 });
    const name = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
    if (!/^[\w.\-]+\.(mp4|m4a)$/.test(name)) return new Response('Não encontrado', { status: 404 });

    const range = req.headers.get('Range');
    let opts = {};
    if (range) {
      const m = range.match(/bytes=(\d*)-(\d*)/);
      if (m) {
        if (m[1] === '' && m[2] !== '') opts.range = { suffix: +m[2] };
        else opts.range = m[2] === '' ? { offset: +m[1] } : { offset: +m[1], length: +m[2] - +m[1] + 1 };
      }
    }
    const obj = await env.VIDEOS.get(name, opts);
    if (!obj) return new Response('Não encontrado', { status: 404 });

    const h = new Headers(cors);
    h.set('Content-Type', name.endsWith('.m4a') ? 'audio/mp4' : 'video/mp4');
    h.set('Accept-Ranges', 'bytes');
    h.set('Cache-Control', 'private, max-age=86400');
    const size = obj.size;
    if (opts.range && obj.range) {
      const off = obj.range.offset ?? (size - obj.range.suffix);
      const len = obj.range.length ?? (size - off);
      h.set('Content-Range', `bytes ${off}-${off + len - 1}/${size}`);
      h.set('Content-Length', String(len));
      return new Response(obj.body, { status: 206, headers: h });
    }
    h.set('Content-Length', String(size));
    return new Response(obj.body, { status: 200, headers: h });
  }
};
