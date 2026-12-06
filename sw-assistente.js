/* Cache próprio do ASSISTENTE: guarda os arquivos dentro do iPhone.
   Abre instantâneo pela cópia guardada e atualiza em segundo plano.
   Mexe SÓ nos arquivos do assistente — o telão (simpsons2), o vídeo 1 e o Cloudflare passam direto. */
const CACHE='assistente-v1';
const BASE=new URL('./',location).pathname;                 // ex.: /previsao/
const FILES=[BASE+'enviar.html', BASE+'ably.min.js',
  BASE+'ini/papel.jpg', BASE+'ini/pag1.webp', BASE+'ini/pag2.webp', BASE+'ini/dock.webp', BASE+'ini/notas-icon.png'];
const MEUS=p => p.endsWith('/enviar.html') || p.endsWith('/ably.min.js')
  || /\/ini\/(papel\.jpg|pag1\.webp|pag2\.webp|dock\.webp|notas-icon\.png)$/.test(p);

self.addEventListener('install',e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });

self.addEventListener('fetch',e=>{
  const req=e.request; if(req.method!=='GET') return;
  const u=new URL(req.url); if(u.origin!==location.origin) return;     // externo (Cloudflare etc.) -> nao mexe
  if(req.mode==='navigate'){                                           // abrir o app
    if(u.pathname.endsWith('/enviar.html')) e.respondWith(servir(BASE+'enviar.html', req));
    return;                                                            // outras paginas (telao, video 1) -> navegador normal
  }
  if(MEUS(u.pathname)) e.respondWith(servir(u.pathname, req));         // arquivos do assistente -> cache-first
});

function servir(key, req){
  return caches.open(CACHE).then(async c=>{
    const hit=await c.match(key,{ignoreSearch:true});
    const net=fetch(req,{cache:'no-store'}).then(r=>{ if(r&&r.ok) c.put(key,r.clone()); return r; }).catch(()=>null);
    if(hit){ return hit; }                                             // instantaneo da copia guardada (atualiza em bg)
    const r=await net; return r || new Response('Sem internet',{status:503});
  });
}
