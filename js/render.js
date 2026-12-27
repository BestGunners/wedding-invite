(function () {
  "use strict";
  var root = document.documentElement;
  var app = document.getElementById("app");
  var progress = document.getElementById("progress");
  var cfg = window.INVITE_CONFIG;
  var observer = null;
  var lb = { list: [], index: 0 };
  var parallaxEls = [], sectionsEls = [], rail = null, railNum = null;
  var ticking = false, doneTimer = null;
  var params = new URLSearchParams(location.search);
  if (params.has("static")) root.classList.add("no-motion");

  var FONTS = {
    editorial: '"Cormorant Garamond","EB Garamond","Baskerville","Georgia","Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif',
    classic: '"Times New Roman","Georgia","Songti SC","STSong","Noto Serif CJK SC","SimSun",serif',
    modern: '"Helvetica Neue","PingFang SC","Microsoft YaHei","Heiti SC",sans-serif'
  };

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function t(key) {
    var l = (cfg.labels && (cfg.labels[root.dataset.lang] || cfg.labels.zh)) || {};
    return l[key] == null ? key : l[key];
  }
  function L(key, lang) { return (cfg.labels && cfg.labels[lang] && cfg.labels[lang][key]) || key; }
  function pair(key) { return L(key, "zh") + " / " + L(key, "en"); }
  function pad(n) { return String(n).padStart(2, "0"); }
  function val(v, fallback) { return v === undefined || v === null || v === "" ? fallback : v; }
  function download(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function motionOn() {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return !reduce && !(cfg.theme && cfg.theme.motion === false);
  }
  function applyTheme() {
    var th = cfg.theme || {};
    root.style.setProperty("--accent", val(th.accent, "#B08D57"));
    root.style.setProperty("--serif", FONTS[th.font] || FONTS.editorial);
    root.classList.toggle("no-motion", th.motion === false || params.has("static"));
    root.classList.toggle("no-grain", th.grain === false);
  }
  function photoCount() { return ((cfg.media && cfg.media.photos) || []).length; }
  function heroIndex() {
    var n = photoCount();
    return Math.min(Number(val(cfg.media && cfg.media.coverIndex, 0)) || 0, Math.max(n - 1, 0));
  }
  function portraitIndex() { return Number(val(cfg.portrait && cfg.portrait.photoIndex, 1)) || 0; }

  function head(num, zh, en, total) {
    return '<div class="section-head">' +
      '<span class="sh-num" data-reveal="up">' + esc(num) + '</span>' +
      '<div class="sh-txt"><span class="sh-zh zh" data-reveal="right">' + esc(zh) + '</span>' +
      '<span class="sh-en en" data-reveal="right" style="--i:1">' + esc(en) + '</span></div>' +
      '<span class="sh-line" data-reveal="line"></span>' +
      '<span class="sh-side" data-reveal="fade">No. ' + esc(num) + ' / ' + esc(total) + '</span></div>';
  }
  function ph(p, i) {
    return '<div class="ph" data-ratio="' + esc(val(p && p.ratio, "portrait")) + '">' +
      '<span class="n">' + esc(pad(i + 1)) + '</span>' +
      '<span class="t">' + esc(t("placeholder")) + '</span></div>';
  }
  function media(p, i, attrs) {
    if (p && p.src) {
      return '<img src="' + esc(p.src) + '" alt="' + esc(p.caption || p.captionEn || "Wedding photograph " + (i + 1)) + '" ' + (attrs || "") + ">";
    }
    return ph(p, i);
  }

  var S = {};
  S.hero = function () {
    var c = cfg.couple || {}, w = cfg.wedding || {}, cp = cfg.copy || {};
    var ps = (cfg.media && cfg.media.photos) || [], hi = heroIndex(), p = ps[hi] || {};
    var heroCfg = cfg.hero || {};
    return '<section class="hero" data-sec="01">' +
      '<div class="hero-media" id="hero-media">' +
      (p.src ? '<img class="hero-img" src="' + esc(p.src) + '" alt="' + esc(p.caption || "Wedding photograph") + '" data-parallax="0.32">' : ph(p, hi)) +
      '<div class="hero-veil"></div>' +
      '<span class="hero-vertical vertical">' + esc(val(heroCfg.vertical, "Wedding invitation · MMXXVII")) + '</span>' +
      '<span class="hero-photo-index">No. ' + esc(pad(hi + 1)) + ' / ' + esc(pad(ps.length)) + '</span></div>' +
      '<div class="hero-panel"><div class="hero-top">' +
      '<span class="eyebrow">' + esc(val(cp.eyebrow, "Wedding invitation")) + '</span>' +
      '<button class="lang-switch" data-act="lang" aria-label="' + esc(t("langSwitch")) + '">' +
      '<span data-v="zh" class="' + (root.dataset.lang === "en" ? "" : "on") + '">中</span>' +
      '<span data-v="en" class="' + (root.dataset.lang === "en" ? "on" : "") + '">EN</span></button></div>' +
      '<div class="hero-content">' +
      '<div class="hero-kicker"><span class="k-line"></span><span>' + esc(val(heroCfg.kicker, "01 — MMXXVII")) + '</span></div>' +
      '<h1 class="hero-title"><span class="line-in zh">' + esc(val(cp.title, "以爱为名")) + '</span>' +
      '<span class="line-in sub">' + esc(val(cp.titleEn, "In the name of love")) + '</span></h1>' +
      '<p class="hero-names zh">' + esc(c.groom) + '<i>&amp;</i>' + esc(c.bride) + '</p>' +
      '<p class="hero-date zh">' + esc(w.date) + ' &nbsp;·&nbsp; ' + esc(w.lunar) + '</p>' +
      '<p class="hero-signature">' + esc(c.groomEn) + ' · ' + esc(c.brideEn) + '</p></div>' +
      '<div class="hero-scroll"><span>' + esc(t("scroll")) + '</span><i></i></div></div></section>';
  };
  S.portrait = function () {
    var ps = (cfg.media && cfg.media.photos) || [], pi = Math.min(portraitIndex(), Math.max(ps.length - 1, 0)), p = ps[pi] || {};
    return '<section class="portrait" data-sec="02">' +
      '<div class="portrait-frame" data-reveal="clip">' +
      (p.src ? '<img src="' + esc(p.src) + '" alt="' + esc(p.caption || "Wedding photograph") + '" data-parallax="0.28">' : ph(p, pi)) +
      '<span class="portrait-tag" data-reveal="fade">No. ' + esc(pad(pi + 1)) + ' / ' + esc(pad(ps.length)) + ' &nbsp;·&nbsp; ' + esc(L("gallery", "en")) + '</span></div>' +
      (p.caption ? '<div class="caption" data-reveal="up">' + esc(p.caption) + '</div>' : "") + '</section>';
  };
  S.details = function () {
    var w = cfg.wedding || {}, c = w.calendar || {};
    var venue = val(w.venue, "");
    var pending = /暂定|待定|TBD/i.test(venue);
    var map = w.mapUrl || (!pending ? "https://uri.amap.com/search?keyword=" + encodeURIComponent(venue) : "");
    var mapBtn = map
      ? '<a class="btn" href="' + esc(map) + '" target="_blank" rel="noopener noreferrer"><span class="dot"></span>' + esc(pair("map")) + '</a>'
      : '<button class="btn disabled" disabled><span class="dot"></span>' + esc(pair("mapPending")) + '</button>';
    var calBtn = (c.enabled !== false && c.start)
      ? '<button class="btn ghost" data-act="cal"><span class="dot"></span>' + esc(pair("calendar")) + '</button>' : "";
    var ds = String(c.start || "").slice(0, 8);
    var mm = ds.slice(4, 6) || "02", dd = ds.slice(6, 8) || "09", yy = ds.slice(0, 4) || "2027";
    return '<section class="details wrap" data-sec="03">' + head("03", L("details", "zh"), L("details", "en"), "06") +
      '<div class="details-body"><div class="big-date">' +
      '<span class="bd-label" data-reveal="fade">' + esc(pair("date")) + '</span>' +
      '<span class="bd-num" data-reveal="clip" data-parallax="0.12">' + esc(mm) + '<i>.</i>' + esc(dd) + '</span>' +
      '<span class="bd-year" data-reveal="up" style="--i:1">' + esc(yy) + '</span>' +
      '<span class="bd-lunar zh" data-reveal="up" style="--i:2">' + [w.lunar, w.week].filter(Boolean).join(" · ") + '</span></div>' +
      '<div class="detail-list">' +
      '<div class="dl-row" data-reveal="right"><span class="k">' + esc(pair("date")) + '</span><span class="v zh">' + esc(w.date) + '</span><span class="sub">' + esc(w.dateEn) + '</span></div>' +
      '<div class="dl-row" data-reveal="right" style="--i:1"><span class="k">' + esc(pair("time")) + '</span><span class="v zh">' + esc(w.time) + '</span><span class="sub">' + esc(w.weekEn) + ' · ' + esc(w.timeEn) + '</span></div>' +
      '<div class="dl-row" data-reveal="right" style="--i:2"><span class="k">' + esc(pair("venue")) + '</span><span class="v zh">' + esc(venue) + '</span><span class="sub">' + esc(w.venueEn) + '</span></div>' +
      '</div></div><div class="actions" data-reveal="up">' + mapBtn + calBtn + '</div></section>';
  };
  S.gallery = function () {
    var ps = (cfg.media && cfg.media.photos) || [], skip = {};
    skip[heroIndex()] = 1; skip[Math.min(portraitIndex(), Math.max(ps.length - 1, 0))] = 1;
    var items = [], list = [], n = 0;
    ps.forEach(function (p, i) {
      if (skip[i]) return;
      var li = -1;
      if (p && p.src) { list.push(p); li = n; n++; }
      items.push({ p: p || {}, i: i, li: li });
    });
    lb.list = list;
    var shapes = [
      { w: "100%", ml: "0", mt: "0px" }, { w: "84%", ml: "auto", mt: "72px" },
      { w: "92%", ml: "0", mt: "0px" }, { w: "100%", ml: "0", mt: "48px" },
      { w: "88%", ml: "auto", mt: "0px" }
    ];
    var figs = items.map(function (o, k) {
      var s = shapes[k % shapes.length];
      var cap = o.p.caption || o.p.captionEn || "";
      var attrs = o.li >= 0
        ? 'data-act="lb-open" data-li="' + o.li + '"' + (k > 1 ? ' loading="lazy"' : "")
        : 'loading="lazy"';
      return '<figure data-reveal="clip" style="--w:' + s.w + ';--ml:' + s.ml + ';--mt:' + s.mt + ';--i:' + (k % 3) + '">' +
        '<div class="media">' + media(o.p, o.i, attrs) + '</div>' +
        '<figcaption><span class="n">' + esc(pad(k + 1)) + '</span><span class="c">' + esc(cap) + '</span></figcaption></figure>';
    }).join("");
    return '<section class="gallery wrap" data-sec="04">' + head("04", L("gallery", "zh"), L("gallery", "en"), "06") +
      '<div class="gallery-grid">' + figs + '</div></section>';
  };
  S.message = function () {
    var cp = cfg.copy || {};
    return '<section class="message" data-sec="05">' + head("05", L("message", "zh"), L("message", "en"), "06") +
      '<div class="message-inner"><span class="m-vertical vertical">' + esc(val(cp.eyebrow, "Wedding invitation")) + ' · MMXXVII</span>' +
      '<p class="quote zh" data-reveal="up">' + esc(cp.message) + '</p>' +
      '<p class="quote-en" data-reveal="right" style="--i:1">' + esc(cp.messageEn) + '</p>' +
      '<div class="ornament" data-reveal="line"></div>' +
      '<p class="closing zh" data-reveal="fade">' + esc(cp.closing) + '</p>' +
      '<p class="signoff zh" data-reveal="right" style="--i:1">' + esc(cp.signoff) + '</p>' +
      '<span class="en" data-reveal="up" style="--i:2">' + esc(cp.signoffEn) + '</span></div></section>';
  };
  S.footer = function () {
    var c = cfg.couple || {}, w = cfg.wedding || {}, cp = cfg.copy || {};
    var words = String(val(cp.footerBig, "Thank you")).split(" ");
    var big = words.length > 1
      ? esc(words.slice(0, -1).join(" ")) + ' <i>' + esc(words[words.length - 1]) + '</i>'
      : '<i>' + esc(words[0]) + '</i>';
    return '<footer class="footer wrap" data-sec="06">' +
      '<div class="footer-big" data-reveal="clip" data-parallax="0.14">' + big + '</div>' +
      '<div class="top"><span class="mark" data-reveal="fade">No. 06 / With love</span>' +
      '<span class="fine" data-reveal="up">' + esc(w.dateEn) + ' · ' + esc(c.groomEn) + ' &amp; ' + esc(c.brideEn) + '</span></div></footer>';
  };

  function overlays() {
    var m = cfg.music || {};
    var music = (m.enabled && m.src)
      ? '<button class="music-toggle" data-act="music" aria-label="' + esc(t("musicOn")) + '"><i></i><i></i><i></i></button>' +
        '<audio id="bgm" src="' + esc(m.src) + '" loop preload="none"></audio>' : "";
    return '<div class="rail"><span class="r-num">01 / 06</span><span class="r-line"></span></div>' + music +
      '<div class="lightbox" id="lightbox" hidden>' +
      '<button class="lb-close" data-act="lb-close">' + esc(t("close")) + ' ×</button>' +
      '<button class="lb-nav lb-prev" data-act="lb-prev">‹</button>' +
      '<img id="lb-img" src="" alt="">' +
      '<button class="lb-nav lb-next" data-act="lb-next">›</button>' +
      '<div class="lb-count" id="lb-count"></div></div>';
  }

  /* ---------- motion ---------- */
  function cacheEls() {
    parallaxEls = Array.prototype.slice.call(app.querySelectorAll("[data-parallax]"));
    sectionsEls = Array.prototype.slice.call(app.querySelectorAll("[data-sec]"));
    rail = app.querySelector(".rail");
    railNum = rail ? rail.querySelector(".r-num") : null;
  }
  function initReveal() {
    if (observer) { observer.disconnect(); observer = null; }
    var els = Array.prototype.slice.call(app.querySelectorAll("[data-reveal]"));
    if (!motionOn() || !("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); observer.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    var vh = window.innerHeight;
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      els.forEach(function (el) {
        if (el.getBoundingClientRect().top < vh * 0.94) el.classList.add("in");
        else observer.observe(el);
      });
    }); });
  }
  function onScrollFrame() {
    var h = document.documentElement.scrollHeight - window.innerHeight;
    var ratio = h > 0 ? Math.min(1, window.scrollY / h) : 0;
    if (progress) progress.style.width = (ratio * 100) + "%";
    if (rail) rail.style.setProperty("--rail", ratio.toFixed(3));
    if (railNum && sectionsEls.length) {
      var mid = window.innerHeight * 0.45, cur = sectionsEls[0];
      sectionsEls.forEach(function (s) {
        var r = s.getBoundingClientRect();
        if (r.top <= mid && r.bottom >= mid) cur = s;
      });
      var total = pad(sectionsEls.length);
      railNum.textContent = pad(cur ? cur.dataset.sec : "01") + " / " + total;
    }
    if (motionOn() && parallaxEls.length) {
      var vh = window.innerHeight;
      parallaxEls.forEach(function (el) {
        var r = el.getBoundingClientRect();
        var d = (r.top + r.height / 2 - vh / 2) / vh;
        var speed = parseFloat(el.dataset.parallax) || 0.1;
        el.style.setProperty("--py", (d * speed * -100).toFixed(1) + "px");
      });
    }
  }
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; onScrollFrame(); });
  }

  function render(data) {
    cfg = data || cfg;
    applyTheme();
    var sections = cfg.sections && cfg.sections.length ? cfg.sections : ["hero", "portrait", "details", "gallery", "message", "footer"];
    app.innerHTML = sections.map(function (id) { return S[id] ? S[id]() : ""; }).join("") + overlays();
    var btn = app.querySelector('[data-act="lang"]');
    if (btn) Array.prototype.forEach.call(btn.children, function (s) {
      s.classList.toggle("on", s.dataset.v === root.dataset.lang);
    });
    cacheEls();
    initReveal();
    var hero = app.querySelector(".hero"), hm = app.querySelector(".hero-media");
    setTimeout(function () {
      if (hero) hero.classList.add("in");
      if (hm) hm.classList.add("in");
    }, motionOn() ? 90 : 0);
    clearTimeout(doneTimer);
    doneTimer = setTimeout(function () { root.classList.add("motion-done"); }, 1900);
    onScroll();
  }

  /* ---------- ics ---------- */
  function icsEscape(s) {
    return String(s == null ? "" : s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  }
  function icsFold(line) {
    var enc = new TextEncoder(), out = [], cur = "", len = 0;
    for (var ch of line) {
      var b = enc.encode(ch).length;
      if (len + b > 74) { out.push(cur); cur = " "; len = 1; }
      cur += ch; len += b;
    }
    out.push(cur);
    return out.join("\r\n");
  }
  function downloadIcs() {
    var c = (cfg.wedding && cfg.wedding.calendar) || {};
    if (!c.start) return;
    var stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    var lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Wedding Invitation//ZH",
      "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
      "UID:wedding-" + c.start + "@invitation", "DTSTAMP:" + stamp,
      "DTSTART:" + c.start, c.end ? "DTEND:" + c.end : "",
      "SUMMARY:" + icsEscape(c.title), "LOCATION:" + icsEscape(c.location),
      "DESCRIPTION:" + icsEscape(c.description),
      "BEGIN:VALARM", "TRIGGER:-PT" + (c.reminderMinutes || 1440) + "M",
      "ACTION:DISPLAY", "DESCRIPTION:" + icsEscape(c.title), "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"
    ].filter(Boolean).map(icsFold);
    download(new Blob([lines.join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" }), "wedding.ics");
  }

  /* ---------- lightbox ---------- */
  function showLb(i) {
    if (!lb.list.length) return;
    lb.index = (i + lb.list.length) % lb.list.length;
    var box = document.getElementById("lightbox");
    document.getElementById("lb-img").src = lb.list[lb.index].src;
    document.getElementById("lb-count").textContent = pad(lb.index + 1) + " / " + pad(lb.list.length);
    box.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeLb() {
    var box = document.getElementById("lightbox");
    if (!box) return;
    box.hidden = true;
    document.getElementById("lb-img").src = "";
    document.body.style.overflow = "";
  }

  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-act]");
    if (!el) return;
    var act = el.dataset.act;
    if (act === "lang") {
      root.dataset.lang = root.dataset.lang === "en" ? "zh" : "en";
      Array.prototype.forEach.call(el.children, function (s) { s.classList.toggle("on", s.dataset.v === root.dataset.lang); });
    } else if (act === "cal") downloadIcs();
    else if (act === "lb-open") showLb(Number(el.dataset.li));
    else if (act === "lb-close") closeLb();
    else if (act === "lb-prev") showLb(lb.index - 1);
    else if (act === "lb-next") showLb(lb.index + 1);
    else if (act === "music") {
      var a = document.getElementById("bgm");
      if (!a) return;
      if (a.paused) { a.play().then(function () { el.classList.add("is-playing"); }).catch(function () {}); }
      else { a.pause(); el.classList.remove("is-playing"); }
    }
  });
  document.addEventListener("keydown", function (e) {
    var box = document.getElementById("lightbox");
    if (!box || box.hidden) return;
    if (e.key === "Escape") closeLb();
    if (e.key === "ArrowLeft") showLb(lb.index - 1);
    if (e.key === "ArrowRight") showLb(lb.index + 1);
  });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });

  render(cfg);

  if (new URLSearchParams(location.search).has("preview")) {
    window.addEventListener("message", function (e) {
      if (e.data && e.data.type === "invite:preview" && e.data.config) {
        closeLb();
        render(e.data.config);
      }
    });
    try { window.parent.postMessage({ type: "invite:ready" }, "*"); } catch (err) {}
  }
})();
