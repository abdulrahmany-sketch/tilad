/* تِلاد 2026.12.30.2 */
/* تِلاد — Service Worker
   ١) الصفحة: من الجهاز فورًا، والنسخة الجديدة بتنزل في الخلفية وبنبلّغ المستخدم.
   ٢) الخطوط والأيقونات والأذان: ملفات ثابتة، اسمها بيتغير لو محتواها اتغير.
   ٣) نص المصحف: كاش مستقل، وتحديث الواجهة ما بيمسحوش.
   ٤) الإشعارات: من غير خادم دفع، وصولها والتطبيق مقفول بيخضع لنظام الجهاز. */
var CACHE = "tilad-shell-v2";
var STATIC_CACHE = "tilad-static-v1";
var QURAN_CACHE = "tilad-quran-v2";
var SCHEDULE_CACHE = "attamat-schedule-v1";
var KEEP_CACHES = [CACHE, STATIC_CACHE, QURAN_CACHE, SCHEDULE_CACHE];
var ROOT = "./";
var ROOT_URL = new URL(ROOT, self.location.href).href;
var ICON = ROOT + "assets/icon-tilad-192.png";
var BADGE = ROOT + "assets/badge-tilad-96.png";
var SHELL = [ROOT, "index.html", "assets/manifest.webmanifest", "assets/manifest-en.webmanifest", "data/cities.json", "lang/en.json"];
var STATIC = ["assets/fonts/AmiriQuran-400-arabic-1.woff2", "assets/fonts/AmiriQuran-400-latin-1.woff2", "assets/fonts/ArefRuqaa-400-arabic-1.woff2", "assets/fonts/ArefRuqaa-400-latin-1.woff2", "assets/fonts/ArefRuqaa-700-arabic-1.woff2", "assets/fonts/ArefRuqaa-700-latin-1.woff2", "assets/fonts/IBMPlexSansArabic-400-arabic-1.woff2", "assets/fonts/IBMPlexSansArabic-400-latin-1.woff2", "assets/fonts/IBMPlexSansArabic-500-arabic-1.woff2", "assets/fonts/IBMPlexSansArabic-500-latin-1.woff2", "assets/fonts/IBMPlexSansArabic-600-arabic-1.woff2", "assets/fonts/IBMPlexSansArabic-600-latin-1.woff2", "assets/fonts/IBMPlexSansArabic-700-arabic-1.woff2", "assets/fonts/IBMPlexSansArabic-700-latin-1.woff2", "assets/icon-tilad-192.png", "assets/icon-tilad-512.png", "assets/icon-tilad-180.png", "assets/icon-tilad-maskable-512.png", "assets/badge-tilad-96.png", "assets/adhan.mp3"];
var QURAN_API = "data/quran-uthmani-1.json";

function cacheOne(cache, url) {
  /* المتخزّن خلاص ما يتنزّلش تاني: تحديث الواجهة بييجي من فتح
     الصفحة نفسه، وأسماء الأيقونات والأذان ثابتة بنسختها */
  return cache.match(url).then(function (cached) {
    return cached ? null : cache.add(url);
  }).catch(function () { /* عنصر واحد ما يوقعش الكل */ });
}
function precacheShell() {
  return caches.open(CACHE).then(function (cache) {
    /* لازم كل ملفات الواجهة تنزل صح، وإلا النسخة القديمة تفضل شغالة */
    return cache.addAll(SHELL.map(function (u) { return new Request(u, { cache: "reload" }); }));
  });
}
function precacheStatic() {
  return caches.open(STATIC_CACHE).then(function (cache) {
    return Promise.all(STATIC.map(function (u) { return cacheOne(cache, u); }));
  }).catch(function () {});
}
function precacheQuran() {
  return caches.open(QURAN_CACHE).then(function (cache) { return cacheOne(cache, QURAN_API); }).catch(function () {});
}
function precacheAll() {
  /* الناقص بس: تحديث الصفحة نفسها شغل refreshPage عشان المستخدم يتبلّغ */
  var shell = caches.open(CACHE).then(function (cache) {
    return Promise.all(SHELL.map(function (u) { return cacheOne(cache, u); }));
  }).catch(function () {});
  return Promise.all([shell, precacheStatic(), precacheQuran()]);
}

self.addEventListener("install", function (event) {
  event.waitUntil(precacheShell().then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      /* على استضافة مشتركة الكاشات بتتشارك بين المواقع: نمسح بتوعنا بس */
      return Promise.all(keys.map(function (key) {
        return KEEP_CACHES.indexOf(key) !== -1 || !/^(tilad|attamat|wadhakkir)-/.test(key) ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
      .then(function () { return loadAndArmSchedule(); })
  );
});

function cacheFirst(cacheName, request) {
  return caches.open(cacheName).then(function (cache) {
    return cache.match(request, { ignoreVary: true, ignoreSearch: true }).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && response.status === 200) cache.put(request, response.clone()).catch(function () {});
        return response;
      });
    });
  });
}
/* الصفحة الجديدة: لو اختلفت عن المحفوظة تتحفظ هي وملفاتها، ونبلّغ الشاشات المفتوحة */
function refreshPage() {
  return caches.open(CACHE).then(function (cache) {
    return Promise.all([fetch(new Request("index.html", { cache: "no-cache" })), cache.match("index.html")]).then(function (r) {
      var fresh = r[0], old = r[1];
      if (!fresh || !fresh.ok) return;
      return Promise.all([fresh.text(), old ? old.text() : ""]).then(function (t) {
        if (t[0] === t[1] || t[0].indexOf("</html>") === -1) return;
        return precacheShell().then(function () {
          if (!old) return;
          return self.clients.matchAll({ type: "window" }).then(function (list) {
            list.forEach(function (c) { c.postMessage({ type: "tilad-update" }); });
          });
        });
      });
    });
  }).catch(function () {});
}
function navigationResponse(event) {
  return caches.open(CACHE).then(function (cache) { return cache.match("index.html"); }).then(function (cached) {
    if (!cached) return fetch(event.request);
    event.waitUntil(new Promise(function (done) { setTimeout(done, 3000); }).then(refreshPage));
    return cached;
  });
}
/* سفاري بيطلب الصوت أجزاء: نقطع الجزء المطلوب من الملف المحفوظ */
function rangeResponse(request) {
  return caches.open(STATIC_CACHE).then(function (cache) { return cache.match(request, { ignoreSearch: true }); }).then(function (full) {
    if (!full) return fetch(request);
    return full.arrayBuffer().then(function (buf) {
      var m = /bytes=(\d*)-(\d*)/.exec(request.headers.get("range")) || [];
      var start = m[1] ? +m[1] : m[2] ? Math.max(0, buf.byteLength - m[2]) : 0;
      var end = m[1] && m[2] ? Math.min(+m[2], buf.byteLength - 1) : buf.byteLength - 1;
      if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + buf.byteLength } });
      return new Response(buf.slice(start, end + 1), { status: 206, headers: {
        "Content-Type": full.headers.get("Content-Type") || "audio/mpeg", "Accept-Ranges": "bytes",
        "Content-Length": String(end - start + 1), "Content-Range": "bytes " + start + "-" + end + "/" + buf.byteLength } });
    });
  });
}

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.href.indexOf(ROOT_URL) !== 0) return;
  var path = url.href.slice(ROOT_URL.length).split(/[?#]/)[0];
  if (path === "version.json") return;
  if (event.request.mode === "navigate") {
    if (path === "" || path === "index.html") event.respondWith(navigationResponse(event));
    return;
  }
  if (path === QURAN_API) { event.respondWith(cacheFirst(QURAN_CACHE, event.request)); return; }
  if (event.request.headers.get("range")) { event.respondWith(rangeResponse(event.request)); return; }
  if (STATIC.indexOf(path) !== -1) { event.respondWith(cacheFirst(STATIC_CACHE, event.request)); return; }
  if (SHELL.indexOf(path) !== -1) event.respondWith(cacheFirst(CACHE, event.request));
});

/* ===== جدولة الإشعارات ===== */
var scheduleTimers = [];
function scheduleKey() {
  return self.registration.scope + "attamat-schedule";
}
function storeSchedule(events) {
  return caches.open(SCHEDULE_CACHE).then(function (cache) {
    return cache.put(scheduleKey(), new Response(JSON.stringify(events), {
      headers: { "Content-Type": "application/json" }
    }));
  }).catch(function () {});
}
function loadSchedule() {
  return caches.open(SCHEDULE_CACHE).then(function (cache) {
    return cache.match(scheduleKey());
  }).then(function (res) {
    return res ? res.json() : [];
  }).catch(function () { return []; });
}
/* شكل الإشعار النظيف: النظام بيحط اسم التطبيق فوق لوحده،
   فالعنوان هو نص الإشعار نفسه من غير تكرار اسم التطبيق في النص.
   وده بيصلّح كمان أي جدولة قديمة محفوظة بالشكل اللي فات. */
function cleanNotifText(title, body) {
  title = String(title || "").trim();
  body = String(body || "").trim();
  var appPrefix = "تِلاد — ";
  if (title === "تِلاد" || title === "تلاد") {
    title = body; body = "";
  } else if (title.indexOf(appPrefix) === 0) {
    title = title.slice(appPrefix.length);
  }
  if (!title) { title = body || "تِلاد"; if (title === body) body = ""; }
  return { title: title, body: body };
}
function fireEvent(ev) {
  var clean = cleanNotifText(ev.title, ev.body);
  return self.registration.showNotification(clean.title, {
    body: clean.body,
    icon: ICON,
    badge: BADGE,
    dir: "rtl",
    lang: "ar",
    tag: ev.tag || "wadhakkir",
    renotify: true,
    vibrate: [200, 100, 200],
    requireInteraction: !!ev.adhan,
    data: { url: ROOT_URL, adhan: ev.adhan || null,
            prayerName: ev.prayerName || null,
            wird: !!ev.wird, sound: ev.sound || null }
  }).catch(function () {});
}
function armSchedule(events) {
  scheduleTimers.forEach(function (t) { clearTimeout(t); });
  scheduleTimers = [];
  var now = Date.now();
  (events || []).forEach(function (ev) {
    if (!ev || !ev.at) return;
    var delay = ev.at - now;
    if (delay > 48 * 3600000) return;
    if (delay <= 0) {
      /* فات من لحظات والتطبيق كان مقفول: الصلاة والصباح والمساء
         يوصلوا، والذكر اللي فات من زمان ما يزعجش */
      if (delay > -120000 && ev.tag !== "wadhakkir-dhikr") fireEvent(ev);
      return;
    }
    scheduleTimers.push(setTimeout(function () { fireEvent(ev); }, delay));
  });
}
function loadAndArmSchedule() {
  return loadSchedule().then(function (events) { armSchedule(events); });
}
self.addEventListener("message", function (event) {
  var data = event.data || {};
  /* الصفحة بتطلب تنزيل كل حاجة دلوقتي (أول فتح، أو رجوع النت،
     أو زرار «نزّل الكل»)، ونرد عليها لما يخلص */
  if (data.type === "attamat-precache") {
    event.waitUntil(precacheAll().then(function () {
      return caches.open(QURAN_CACHE).then(function (cache) {
        return cache.match(QURAN_API, { ignoreVary: true });
      }).then(function (quran) {
        if (event.source && event.source.postMessage) {
          event.source.postMessage({ type: "attamat-offline-ready",
            quran: !!quran });
        }
      }).catch(function () {});
    }));
  }
  if (data.type === "tilad-refresh") event.waitUntil(refreshPage(true));
  if (data.type === "attamat-schedule" && Array.isArray(data.events)) {
    event.waitUntil(storeSchedule(data.events).then(function () {
      armSchedule(data.events);
    }));
  }
});
/* مزامنة دورية في الخلفية لو الجهاز سمح: نصحى نراجع الجدولة
   المحفوظة ونسلّح مؤقتاتها من جديد */
self.addEventListener("periodicsync", function (event) {
  if (event.tag === "attamat-reminders") event.waitUntil(loadAndArmSchedule());
});
self.addEventListener("sync", function (event) {
  if (event.tag === "attamat-reminders") event.waitUntil(loadAndArmSchedule());
});

self.addEventListener("push", function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) {
    data = { body: event.data ? event.data.text() : "" };
  }
  var clean = cleanNotifText(data.title, data.body);
  event.waitUntil(
    self.registration.showNotification(clean.title, {
      body: clean.body,
      icon: ICON,
      badge: BADGE,
      dir: "rtl",
      lang: "ar",
      tag: data.tag || "wadhakkir",
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url: ROOT_URL, adhan: data.adhan || null,
              prayerName: data.prayerName || null }
    })
  );
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var data = event.notification.data || {};
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true })
      .then(function (clients) {
        for (var i = 0; i < clients.length; i++) {
          if ("focus" in clients[i]) {
            if (data.adhan) {
              clients[i].postMessage({ type: "attamat-play-adhan",
                prayerName: data.prayerName || "" });
            }
            if (data.wird) {
              clients[i].postMessage({ type: "attamat-play-wird",
                sound: data.sound || "" });
            }
            return clients[i].focus();
          }
        }
        if (self.clients.openWindow) {
          var url = data.url || ROOT_URL;
          if (data.adhan) {
            url += (url.indexOf("?") === -1 ? "?" : "&")
              + "adhan=" + encodeURIComponent(data.prayerName || data.adhan);
          }
          if (data.wird) {
            url += (url.indexOf("?") === -1 ? "?" : "&")
              + "wird=" + encodeURIComponent(data.sound || "chime");
          }
          return self.clients.openWindow(url);
        }
      })
  );
});
