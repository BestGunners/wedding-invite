(function () {
  "use strict";
  var root = document.documentElement;
  var app = document.getElementById("app");
  var progress = document.getElementById("progress");
  var cfg = window.INVITE_CONFIG;
  var observer = null;
  var lb = { list: [], index: 0 };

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

  function applyTheme() {
    var th = cfg.theme || {};
    root.style.setProperty("--accent", val(th.accent, "#B08D57"));
    root.style.setProperty("--serif", FONTS[th.font] || FONTS.editorial);
    root.classList.toggle("no-motion", th.motion === false);
    root.classList.toggle("no-grain", th.grain === false);
  }

  function head(num, zh, en) {
    return '<div class="section-head reveal">' +
      '<div><span class="num">' + esc(num) + ' /</span> ' +
      '<span class="label zh">' + esc(zh) + '</span>' +
      '<span class="en">' + esc(en) + '</span></div>' +
      '<span class="line"></span><span class="eyebrow accent">No. ' + esc(num) + '</span></div>';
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
    return '<section class="hero wrap">' +
      '<div class="hero-top">' +
      '<span class="eyebrow">' + esc(val(cp.eyebrow, "Wedding invitation")) + '</span>' +
      '<button class="lang-switch" data-act="lang" aria-label="' + esc(t("langSwitch")) + '">' +
      '<span data-v="zh" class="' + (root.dataset.lang === "en" ? "" : "on") + '">中</span>' +
      '<span data-v="en" class="' + (root.dataset.lang === "en" ? "on" : "") + '">EN</span></button></div>' +
      '<div class="hero-body">' +
      '<div class="hero-index reveal">No. 01 &nbsp;·&nbsp; MMXXVII</div>' +
      '<h1 class="hero-title zh reveal">' + esc(val(cp.title, "以爱为名")) + '</h1>' +
      '<p class="hero-title-en reveal">' + esc(val(cp.titleEn, "In the name of love")) + '</p>' +
      '<hr class="hero-rule reveal">' +
      '<p class="hero-names zh reveal">' + esc(c.groom) + '<span class="amp">&amp;</span>' + esc(c.bride) + '</p>' +
      '<p class="en reveal" style="text-align:center;letter-spacing:.3em">' + esc(c.groomEn) + ' · ' + esc(c.brideEn) + '</p>' +
      '<p class="hero-date zh reveal">' + esc(w.date) + ' &nbsp;·&nbsp; ' + esc(w.lunar) + '</p>' +
      '</div>' +
      '<div class="hero-scroll">' + esc(t("scroll")) + '<i></i></div>' +
      '</section>';
  };
  S.portrait = function () {
    var m = cfg.media || {}, ps = m.photos || [], i = Math.min(val(m.coverIndex, 0), Math.max(ps.length - 1, 0));
    var p = ps[i] || {};
    return '<section class="portrait wrap"><div class="frame reveal">' + media(p, i) + '</div>' +
      (p.caption ? '<div class="caption reveal">' + esc(p.caption) + '</div>' : "") +
      '</section>';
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
    return '<section class="details wrap">' + head("03", L("details", "zh"), L("details", "en")) +
      '<div class="detail-grid">' +
      '<div class="detail-col reveal"><div class="k">' + esc(pair("date")) + '</div><div class="v zh">' + esc(w.date) + '</div>' +
      '<div class="sub zh">' + [w.week, w.lunar].filter(Boolean).join(" · ") + '</div><div class="sub">' + esc(w.dateEn) + '</div></div>' +
      '<div class="detail-col reveal"><div class="k">' + esc(pair("time")) + '</div><div class="v zh">' + esc(w.time) + '</div>' +
      '<div class="sub">' + esc(w.weekEn) + ' · ' + esc(w.timeEn) + '</div></div>' +
      '<div class="detail-col reveal"><div class="k">' + esc(pair("venue")) + '</div><div class="v zh">' + esc(venue) + '</div>' +
      '<div class="sub">' + esc(w.venueEn) + '</div></div>' +
      '</div><div class="actions reveal">' + mapBtn + calBtn + '</div></section>';
  };
  S.gallery = function () {
    var m = cfg.media || {}, ps = m.photos || [], cover = Math.min(val(m.coverIndex, 0), Math.max(ps.length - 1, 0));
    var items = [], list = [], n = 0;
    ps.forEach(function (p, i) {
      if (i === cover) return;
      var li = -1;
      if (p && p.src) { list.push(p); li = n; n++; }
      items.push({ p: p || {}, i: i, li: li });
    });
    lb.list = list;
    var figs = items.map(function (o, k) {
      var cap = o.p.caption || o.p.captionEn || "";
      var attrs = o.li >= 0
        ? 'data-act="lb-open" data-li="' + o.li + '"' + (k > 1 ? ' loading="lazy"' : "")
        : 'loading="lazy"';
      return '<figure class="reveal"><div class="media">' + media(o.p, o.i, attrs) + '</div>' +
        '<figcaption><span class="n">' + esc(pad(k + 1)) + '</span><span class="c">' + esc(cap) + '</span></figcaption></figure>';
    }).join("");
    return '<section class="gallery wrap">' + head("04", L("gallery", "zh"), L("gallery", "en")) +
      '<div class="gallery-grid">' + figs + '</div></section>';
  };
  S.message = function () {
    var cp = cfg.copy || {};
    return '<section class="message wrap">' + head("05", L("message", "zh"), L("message", "en")) +
      '<p class="quote zh reveal">' + esc(cp.message) + '</p>' +
      '<p class="quote-en reveal">' + esc(cp.messageEn) + '</p>' +
      '<div class="ornament reveal"></div>' +
      '<p class="closing zh reveal">' + esc(cp.closing) + '</p>' +
      '<p class="signoff zh reveal">' + esc(cp.signoff) + '</p>' +
      '<p class="en reveal" style="text-align:center">' + esc(cp.signoffEn) + '</p></section>';
  };
  S.footer = function () {
    var c = cfg.couple || {}, w = cfg.wedding || {};
    return '<footer class="footer wrap"><hr class="rule"><div class="top">' +
      '<span class="mark">No. 02 / With love</span>' +
      '<span class="fine">' + esc(w.dateEn) + ' · ' + esc(c.groomEn) + ' &amp; ' + esc(c.brideEn) + '</span>' +
      '</div></footer>';
  };

  function overlays() {
    var m = cfg.music || {};
    var music = (m.enabled && m.src)
      ? '<button class="music-toggle" data-act="music" aria-label="' + esc(t("musicOn")) + '"><i></i><i></i><i></i></button>' +
        '<audio id="bgm" src="' + esc(m.src) + '" loop preload="none"></audio>' : "";
    return music +
      '<div class="lightbox" id="lightbox" hidden>' +
      '<button class="lb-close" data-act="lb-close">' + esc(t("close")) + ' ×</button>' +
      '<button class="lb-nav lb-prev" data-act="lb-prev">‹</button>' +
      '<img id="lb-img" src="" alt="">' +
      '<button class="lb-nav lb-next" data-act="lb-next">›</button>' +
      '<div class="lb-count" id="lb-count"></div></div>';
  }

  function initReveal() {
    if (observer) { observer.disconnect(); observer = null; }
    var els = Array.prototype.slice.call(app.querySelectorAll(".reveal"));
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if ((cfg.theme && cfg.theme.motion === false) || reduce || !("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); observer.unobserve(e.target); }
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });
    els.forEach(function (el) {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.95) el.classList.add("in");
      else observer.observe(el);
    });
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
    initReveal();
  }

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
    } else if (act === "cal") {
      downloadIcs();
    } else if (act === "lb-open") {
      showLb(Number(el.dataset.li));
    } else if (act === "lb-close") {
      closeLb();
    } else if (act === "lb-prev") {
      showLb(lb.index - 1);
    } else if (act === "lb-next") {
      showLb(lb.index + 1);
    } else if (act === "music") {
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
  window.addEventListener("scroll", function () {
    if (!progress) return;
    var h = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = (h > 0 ? (window.scrollY / h) * 100 : 0) + "%";
  }, { passive: true });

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
