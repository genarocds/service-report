var C="svc-v8c",A=["./","index.html","manifest.webmanifest"],X=["https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js","https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"];
self.addEventListener("install",function(e){e.waitUntil(caches.open(C).then(function(c){return c.addAll(A).then(function(){return Promise.all(X.map(function(u){return c.add(u).catch(function(){})}))})}).then(function(){return self.skipWaiting()}))});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x!==C}).map(function(x){return caches.delete(x)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener("fetch",function(e){
  var q=e.request;if(q.method!=="GET")return;if(q.url.indexOf("supabase.co")>-1)return;
  e.respondWith(caches.match(q).then(function(r){
    var net=fetch(q).then(function(res){if(res&&(res.ok||res.type==="opaque")){var cp=res.clone();caches.open(C).then(function(c){c.put(q,cp)})}return res}).catch(function(){return r||caches.match("index.html")});
    return r||net;
  }));
});
