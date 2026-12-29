// Network-first static shell only. Never cache account data, API responses, or private images.
const CACHE='watt-shell-rdu-v21-tavern';
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./index.html','./manifest.webmanifest','./art/tavern/Branding/app_icon_192.png','./art/tavern/Branding/app_icon_512.png'])).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('watt-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin)return;if(r.mode==='navigate'){e.respondWith(fetch(r).catch(()=>caches.match('./index.html')));return;}if(['manifest.webmanifest','art/tavern/Branding/app_icon_192.png','art/tavern/Branding/app_icon_512.png','game-resources.json'].some(n=>u.pathname.endsWith('/'+n)))e.respondWith(fetch(r).then(async res=>{if(res.ok){const c=await caches.open(CACHE);await c.put(r,res.clone());}return res;}).catch(()=>caches.match(r)));});
self.addEventListener('push',event=>{
  let payload;
  try{payload=event.data?.json()?.data;}catch{return;}
  if(!payload?.id||!payload.title)return;
  const survey=payload.route==='gameSurvey=1';
  const route=survey?'?gameSurvey=1':/^reviewMembership=[A-Za-z0-9_-]{1,80}$/.test(payload.route||'')?'?'+payload.route:'';
  event.waitUntil(self.registration.showNotification(String(payload.title).slice(0,100),{
    body:String(payload.body||'').slice(0,240),icon:'./art/tavern/Branding/app_icon_192.png',tag:String(payload.id).slice(0,100),
    data:{route},...(survey?{actions:[{action:'survey',title:'Take Game Survey'}]}:route?{actions:[{action:'review',title:'Review New Memberships'}]}:{})
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const route=event.notification.data?.route||'';
  const destination=new URL('./'+route,self.registration.scope);
  if(destination.origin===self.location.origin)event.waitUntil(self.clients.openWindow(destination.href));
});
