var C="svc-v5",A=["./","index.html","manifest.webmanifest"];
self.addEventListener("install",function(e){e.waitUntil(caches.open(C).then(function(c){return c.addAll(A)}).then(function(){return self.skipWaiting()}))});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x!==C}).map(function(x){return caches.delete(x)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener("fetch",function(e){
  var q=e.request;if(q.method!=="GET")return;if(q.url.indexOf("supabase.co")>-1)return;
  e.respondWith(caches.match(q).then(function(r){
    var net=fetch(q).then(function(res){if(res&&(res.ok||res.type==="opaque")){var cp=res.clone();caches.open(C).then(function(c){c.put(q,cp)})}return res}).catch(function(){return r||caches.match("index.html")});
    return r||net;
  }));
});
