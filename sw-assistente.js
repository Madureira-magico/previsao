/* DESATIVADO: este service worker se autodesinstala e limpa o cache.
   (O cache proprio estava interferindo no envio no Safari. A tela branca ja e
    resolvida carregando o Ably de forma assincrona, sem precisar de service worker.) */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>{ e.waitUntil((async()=>{
  try{ const ks=await caches.keys(); await Promise.all(ks.map(k=>caches.delete(k))); }catch(_){}
  try{ await self.registration.unregister(); }catch(_){}
  try{ const cs=await self.clients.matchAll(); cs.forEach(c=>{ try{ c.navigate(c.url); }catch(_){} }); }catch(_){}
})()); });
/* sem handler de fetch -> nao intercepta mais nada */
