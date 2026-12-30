/* تِلاد — Service Worker
   إشعارات نظام حقيقية على الجوال نفسه: ذكر كل ربع ساعة، وأذكار
   الصباح والمساء، وإشعار عند كل صلاة «حان وقت صلاة…». الصفحة
   بتبعت الجدولة الجاية هنا فتتحفظ وتتسلّح بمؤقتات، وبتتسجل كمان
   كإشعارات مجدولة في النظام نفسه لو الجهاز يدعمها. وضغطة إشعار
   الصلاة تفتح التطبيق وتشغّل صوت الأذان.
   للنشر الكامل يوضع هذا الملف في جذر الموقع باسم sw.js حتى يتحكم
   في صفحة التطبيق كلها؛ ولو فضل في assets بيشتغل بنطاقه الطبيعي
   والإشعارات توصلك برضه. ومن غير خادم دفع، وصول الإشعارات
   والتطبيق مقفول تمامًا بيخضع لما يسمح به نظام الجهاز.

   من غير نت بعد أول مرة: أول فتح بالنت بيخزّن كل حاجة على الجهاز —
   صفحة التطبيق نفسها (الأذكار كلها جواها)، والأيقونات، وصوت الأذان،
   وخطوط القراءة، ونص المصحف العثماني كاملًا من مصدره الموثق،
   ومواقيت الصلاة اللي اتجابت. بعد كده التطبيق بيفتح ويشتغل كله
   من الجهاز، والنت لو رجع بيحدّث النسخة في الخلفية بهدوء. */
var CACHE = "tilad-shell-v1";
/* نص المصحف العثماني في كاش مستقل، عشان تحديث واجهة التطبيق
   ما يمسحوش ويضطر المستخدم ينزّله من جديد */
var QURAN_CACHE = "attamat-quran-v1";
var SCHEDULE_CACHE = "attamat-schedule-v1";
/* الخطوط ومواقيت الصلاة في كاشات مستقلة لنفس السبب: تحديث
   الواجهة ما يمسحهمش */
var FONT_CACHE = "attamat-fonts-v1";
var API_CACHE = "attamat-api-v1";
var KEEP_CACHES = [CACHE, QURAN_CACHE, SCHEDULE_CACHE, FONT_CACHE, API_CACHE];
/* جذر التطبيق بالنسبة لمكان الملف ده: في الجذر أو جوه assets */
var ROOT = self.location.pathname.indexOf("/assets/") !== -1 ? "../" : "./";
var ROOT_URL = new URL(ROOT, self.location.href).href;
var ICON = ROOT + "assets/icon-tilad-192.png";
var BADGE = ROOT + "assets/badge-tilad-96.png";
var SHELL = [
  ROOT,
  ROOT + "index.html",
  ROOT + "assets/manifest.webmanifest",
  ROOT + "assets/icon-tilad-192.png",
  ROOT + "assets/icon-tilad-512.png",
  ROOT + "assets/icon-tilad-180.png",
  ROOT + "assets/icon-tilad-maskable-512.png",
  ROOT + "assets/badge-tilad-96.png",
  ROOT + "assets/adhan.mp3"
];
var QURAN_API = "https://api.alquran.cloud/v1/quran/quran-uthmani";
/* نفس رابط الخطوط اللي في الصفحة بالحرف، عشان الكاش يلاقيه */
var FONTS_CSS = "https://fonts.googleapis.com/css2?family=Aref+Ruqaa:wght@400;700&family=Amiri+Quran&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap";

function cacheOne(cache, url) {
  /* المتخزّن خلاص ما يتنزّلش تاني: تحديث الواجهة بييجي من فتح
     الصفحة نفسه، وأسماء الأيقونات والأذان ثابتة بنسختها */
  return cache.match(url).then(function (cached) {
    return cached ? null : cache.add(url);
  }).catch(function () { /* عنصر واحد ما يوقعش الكل */ });
}
/* تخزين الخطوط: ملف الـCSS الأول، وبعده ملفات الخط اللي جواه */
function precacheFonts() {
  return caches.open(FONT_CACHE).then(function (cache) {
    return cache.match(FONTS_CSS, { ignoreVary: true }).then(function (cachedCss) {
      if (cachedCss) return null;
      return fetch(FONTS_CSS).then(function (response) {
        if (!response || !response.ok) return null;
        var copy = response.clone();
        return response.text().then(function (css) {
          var urls = [];
          var re = /url\((https:[^)]+)\)/g;
          var m;
          while ((m = re.exec(css)) !== null) {
            if (urls.indexOf(m[1]) === -1) urls.push(m[1]);
          }
          return cache.put(FONTS_CSS, copy).then(function () {
            return Promise.all(urls.map(function (u) { return cacheOne(cache, u); }));
          });
        });
      });
    });
  }).catch(function () {});
}
/* تخزين المصحف كاملًا من أول مرة، لو لسه ما اتخزنش */
function precacheQuran() {
  return caches.open(QURAN_CACHE).then(function (cache) {
    return cache.match(QURAN_API, { ignoreVary: true }).then(function (cached) {
      if (cached) return null;
      return fetch(QURAN_API).then(function (response) {
        if (response && response.ok) return cache.put(QURAN_API, response);
        return null;
      });
    });
  }).catch(function () {});
}
/* كل حاجة مرة واحدة: الواجهة والأيقونات والأذان والخطوط والمصحف.
   كل عنصر لوحده، فشل أي عنصر ما يمنعش الباقي، واللي فشل
   بيتحاول تاني مع أول فتح جاي بالنت أو من زرار «نزّل الكل». */
function precacheAll() {
  return Promise.all([
    caches.open(CACHE).then(function (cache) {
      return Promise.all(SHELL.map(function (url) { return cacheOne(cache, url); }));
    }).catch(function () {}),
    precacheFonts(),
    precacheQuran()
  ]);
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    precacheAll().then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return KEEP_CACHES.indexOf(key) !== -1 ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
      .then(function () { return loadAndArmSchedule(); })
  );
});

/* الكاش أولًا، والشبكة لو لسه ما اتخزنش وبعدها يتخزّن */
function cacheFirst(cacheName, request) {
  return caches.open(cacheName).then(function (cache) {
    return cache.match(request, { ignoreVary: true }).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && (response.ok || response.type === "opaque")) {
          cache.put(request, response.clone()).catch(function () {});
        }
        return response;
      });
    });
  });
}
/* الشبكة أولًا بمهلة قصيرة لفتح الصفحة: لو النت موجود تيجي أحدث
   نسخة، ولو مقطوع أو بطيء تفتح النسخة المتخزنة على طول */
function navigationResponse(request) {
  var fromCache = function () {
    /* نسخة index.html هي الأحدث دايمًا لأن كل فتح بالنت بيحدّثها */
    return caches.match(ROOT + "index.html").then(function (cached) {
      return cached || caches.match(request, { ignoreSearch: true })
        .then(function (hit) { return hit || caches.match(ROOT); });
    });
  };
  var network = fetch(request).then(function (response) {
    if (response && response.ok) {
      var copy = response.clone();
      caches.open(CACHE).then(function (cache) {
        cache.put(ROOT + "index.html", copy);
      }).catch(function () {});
    }
    return response;
  });
  var timed = new Promise(function (resolve) {
    var settled = false;
    var timer = setTimeout(function () {
      if (settled) return;
      settled = true;
      fromCache().then(function (cached) {
        /* مفيش نسخة متخزنة: نستنى الشبكة زي ما هي */
        resolve(cached || network);
      });
    }, 2500);
    network.then(function (response) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(response);
    }, function () {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(fromCache());
    });
  });
  return timed;
}

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  var url = new URL(event.request.url);
  /* نص المصحف من مصدره الموثق: الكاش أولًا عشان يشتغل من غير نت
     بعد أول تنزيل، والشبكة لو لسه ما اتخزنش */
  if (url.hostname === "api.alquran.cloud") {
    event.respondWith(cacheFirst(QURAN_CACHE, event.request));
    return;
  }
  /* الخطوط: من الجهاز بعد أول مرة، بشكلها الكامل من غير نت */
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(cacheFirst(FONT_CACHE, event.request));
    return;
  }
  /* مواقيت الصلاة واسم المدينة: رابط المواقيت فيه تاريخ اليوم
     نفسه، فالمتخزّن يفضل صح، ومن غير نت الشاشة تلاقي مواقيتها */
  if (url.hostname === "api.aladhan.com" || url.hostname === "api.bigdatacloud.net") {
    event.respondWith(cacheFirst(API_CACHE, event.request));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === "navigate") {
    event.respondWith(navigationResponse(event.request));
    return;
  }
  /* باقي ملفات التطبيق (أيقونات، أذان، تعريف التطبيق): المتخزّن
     يظهر على طول، والتحديث بييجي في الخلفية لو فيه نت. طلبات
     الصوت الجزئية بتعدي على الشبكة الأول عشان التشغيل ما يتعطلش،
     ولو مفيش نت يرجع الملف المتخزّن كاملًا */
  if (event.request.headers.get("range")) {
    event.respondWith(
      fetch(event.request).catch(function () {
        return caches.match(event.request, { ignoreSearch: true });
      })
    );
    return;
  }
  event.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(event.request, { ignoreSearch: true }).then(function (cached) {
        var network = fetch(event.request).then(function (response) {
          if (response && response.ok) {
            cache.put(event.request, response.clone()).catch(function () {});
          }
          return response;
        }).catch(function () { return cached; });
        return cached || network;
      });
    })
  );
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
