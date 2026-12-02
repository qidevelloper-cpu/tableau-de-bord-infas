/* Révision INFAS — page des correcteurs : affiche les alertes (y compris celles envoyées par le serveur quand le navigateur
   est fermé) et rouvre la bonne page quand on touche l'alerte.
   Le texte vient de Supabase (push_message, supabase/correcteurs/7_delegation.sql) : « nouvelles questions à vérifier »
   pour un correcteur ; questions à trancher ou note du soir pour l'administrateur. Ne met rien en cache. */
const SB = {url: 'https://fsdcxvszvyjquzdjanpo.supabase.co', key: 'sb_publishable_dZGt5cfkEDeH-z5uoUa8kA_UXGQFkzi'};
const DEFAUT = {titre: 'Nouvelles questions à vérifier', corps: 'Des élèves ont signalé des questions : donne ton avis avec ton cours.', url: 'correcteurs.html'};
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
async function message() {
  try {
    const sub = await self.registration.pushManager.getSubscription(); if (!sub) return DEFAUT;
    const r = await fetch(SB.url + '/rest/v1/rpc/push_message', {method: 'POST', headers: {apikey: SB.key, 'Content-Type': 'application/json'},
      body: JSON.stringify({p_endpoint: sub.endpoint})});
    if (!r.ok) return DEFAUT; const m = await r.json();
    return m && m.titre ? {titre: String(m.titre).slice(0, 80), corps: String(m.corps || '').slice(0, 200), url: /^(index|correcteurs)\.html(#[a-z-]*)?$/.test(m.url) ? m.url : 'correcteurs.html'} : DEFAUT;
  } catch (e) { return DEFAUT; }
}
self.addEventListener('push', e => {
  e.waitUntil(message().then(m => self.registration.showNotification(m.titre, {
    body: m.corps, tag: m.url.startsWith('index') ? 'ri-admin' : 'ri-correcteurs', renotify: true, data: {url: m.url}})));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = (e.notification.data && e.notification.data.url) || 'correcteurs.html', page = url.split('#')[0];
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(L => {
    const c = L.find(w => w.url.includes(page));
    return c ? c.focus() : self.clients.openWindow(url);
  }));
});
