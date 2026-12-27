(function () {
  "use strict";
  var cfg = JSON.parse(JSON.stringify(window.INVITE_CONFIG));
  var state = { photos: [], audioFile: null, audioURL: null, coverData: null, dragFrom: -1 };
  var frame = document.getElementById("frame");
  var timer = null;
  var ALL_SECTIONS = [
    { id: "hero", zh: "开场封面", en: "Hero" },
    { id: "portrait", zh: "满幅主照", en: "Portrait" },
    { id: "details", zh: "婚礼信息", en: "Details" },
    { id: "gallery", zh: "照片画廊", en: "Gallery" },
    { id: "message", zh: "寄语落款", en: "Message" },
    { id: "footer", zh: "页脚", en: "Footer" }
  ];

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function pad(n) { return String(n).padStart(2, "0"); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function getPath(o, p) { return p.split(".").reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
  function setPath(o, p, v) {
    var ks = p.split("."), last = ks.pop(), cur = o;
    ks.forEach(function (k) { if (cur[k] == null || typeof cur[k] !== "object") cur[k] = {}; cur = cur[k]; });
    cur[last] = v;
  }
  function toast(msg) {
    var el = document.getElementById("toast");
    el.textContent = msg; el.hidden = false;
    clearTimeout(el._t); el._t = setTimeout(function () { el.hidden = true; }, 3800);
  }
  function download(blob, name) {
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function safeName(n) { return String(n || "music.mp3").replace(/[^a-zA-Z0-9._-]/g, "_"); }

  /* ---------- form ---------- */
  function fillForm() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-path]"), function (el) {
      if (!el.classList.contains("f")) return;
      var v = getPath(cfg, el.dataset.path);
      if (el.type === "checkbox") return;
      el.value = v == null ? "" : v;
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-bool]"), function (el) { el.checked = getPath(cfg, el.dataset.bool) !== false; });
    Array.prototype.forEach.call(document.querySelectorAll("[data-num]"), function (el) { el.value = getPath(cfg, el.dataset.num); });
    document.getElementById("accent-color").value = cfg.theme.accent || "#B08D57";
  }

  function onFormChange(e) {
    var el = e.target;
    if (el.id === "accent-color") { cfg.theme.accent = el.value; document.getElementById("accent-text").value = el.value; }
    else if (el.dataset.bool) setPath(cfg, el.dataset.bool, el.checked);
    else if (el.dataset.num) setPath(cfg, el.dataset.num, Number(el.value));
    else if (el.dataset.path && el.classList.contains("f")) {
      setPath(cfg, el.dataset.path, el.value);
      if (el.id === "accent-text" && /^#[0-9a-fA-F]{6}$/.test(el.value)) document.getElementById("accent-color").value = el.value;
    } else if (el.dataset.cap !== undefined) {
      state.photos[Number(el.dataset.cap)].caption = el.value;
    } else return;
    updateMeta(); schedule();
  }

  /* ---------- preview ---------- */
  function previewCfg() {
    var c = clone(cfg);
    c.media = c.media || {};
    c.media.photos = state.photos.map(function (p) {
      return { src: p._data || p.src || "", ratio: p.ratio || "portrait", caption: p.caption || "", captionEn: p.captionEn || "" };
    });
    c.media.coverIndex = Math.min(Number(cfg.media.coverIndex) || 0, Math.max(c.media.photos.length - 1, 0));
    if (state.audioURL) { c.music = c.music || {}; c.music.src = state.audioURL; }
    return c;
  }
  function push() {
    try { frame.contentWindow.postMessage({ type: "invite:preview", config: previewCfg() }, "*"); } catch (err) {}
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(push, 160); }

  /* ---------- photos ---------- */
  function compress(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1600, scale = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        var d = c.toDataURL("image/webp", 0.82), mime = "image/webp";
        if (d.indexOf("data:image/webp") !== 0) { d = c.toDataURL("image/jpeg", 0.86); mime = "image/jpeg"; }
        URL.revokeObjectURL(url);
        resolve({ data: d, mime: mime, ratio: img.width >= img.height ? "landscape" : "portrait" });
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("无法读取 " + file.name)); };
      img.src = url;
    });
  }
  function renderPhotos() {
    var list = document.getElementById("photo-list");
    list.innerHTML = state.photos.map(function (p, i) {
      var thumb = (p._data || p.src) ? '<img src="' + esc(p._data || p.src) + '" alt="">' : '<div class="ph-mini">' + esc(pad(i + 1)) + '</div>';
      var size = p._data ? Math.round(p._data.length * 0.75 / 1024) + " KB" : (p.src ? "项目素材" : "占位");
      return '<div class="ed-item" draggable="true" data-i="' + i + '">' +
        '<span class="grip">⠿</span>' + thumb +
        '<div class="txt"><b>Photo ' + esc(pad(i + 1)) + (Number(cfg.media.coverIndex) === i ? " · 主照" : "") + '</b>' +
        '<small>' + esc(p.ratio === "landscape" ? "横版" : "竖版") + ' · ' + esc(size) + '</small>' +
        '<input class="cap-input" data-cap="' + i + '" placeholder="照片说明（可选）" value="' + esc(p.caption || "") + '"></div>' +
        '<button class="mini" data-photo="cover" data-i="' + i + '">设主照</button>' +
        '<button class="mini" data-photo="ratio" data-i="' + i + '">横/竖</button>' +
        '<button class="mini" data-photo="up" data-i="' + i + '">↑</button>' +
        '<button class="mini danger" data-photo="del" data-i="' + i + '">×</button></div>';
    }).join("");
    var opts = function (active) {
      return state.photos.map(function (p, i) {
        return '<option value="' + i + '"' + (Number(active) === i ? " selected" : "") + '>Photo ' + pad(i + 1) + '</option>';
      }).join("");
    };
    document.getElementById("cover-select").innerHTML = opts(cfg.media.coverIndex);
    if (cfg.portrait) document.getElementById("portrait-select").innerHTML = opts(cfg.portrait.photoIndex);
    var withData = state.photos.filter(function (p) { return p._data || p.src; }).length;
    document.getElementById("photo-stat").textContent = state.photos.length + " 个槽位 · " + withData + " 张已有照片 · 自动压缩为 WebP，最长边 1600px";
  }
  function photoAction(act, i) {
    if (act === "cover") cfg.media.coverIndex = i;
    else if (act === "ratio") state.photos[i].ratio = state.photos[i].ratio === "landscape" ? "portrait" : "landscape";
    else if (act === "del") {
      state.photos.splice(i, 1);
      var last = Math.max(state.photos.length - 1, 0);
      if (Number(cfg.media.coverIndex) > last) cfg.media.coverIndex = last;
      if (cfg.portrait && Number(cfg.portrait.photoIndex) > last) cfg.portrait.photoIndex = last;
    } else if (act === "up" && i > 0) {
      var x = state.photos.splice(i, 1)[0]; state.photos.splice(i - 1, 0, x);
      cfg.media.coverIndex = Math.min(Number(cfg.media.coverIndex) || 0, Math.max(state.photos.length - 1, 0));
    }
    renderPhotos(); schedule();
  }

  /* ---------- sections ---------- */
  function renderSections() {
    var list = document.getElementById("section-list");
    list.innerHTML = ALL_SECTIONS.map(function (s) {
      var idx = (cfg.sections || []).indexOf(s.id), on = idx >= 0;
      return '<div class="ed-item" data-id="' + s.id + '">' +
        '<label class="ed-check"><input type="checkbox" data-section="' + s.id + '"' + (on ? " checked" : "") + '></label>' +
        '<div class="txt"><b>' + esc(pad(idx >= 0 ? idx + 1 : 0)) + ' · ' + esc(s.zh) + '</b><small>' + esc(s.en) + '</small></div>' +
        '<button class="mini" data-sec="up"' + (idx <= 0 ? " disabled" : "") + '>↑</button>' +
        '<button class="mini" data-sec="down"' + (idx < 0 || idx >= cfg.sections.length - 1 ? " disabled" : "") + '>↓</button></div>';
    }).join("");
  }
  function sectionAction(act, id) {
    var arr = cfg.sections || (cfg.sections = []), i = arr.indexOf(id);
    if (act === "toggle") {
      if (i >= 0) arr.splice(i, 1);
      else {
        var order = ALL_SECTIONS.map(function (s) { return s.id; });
        var pos = arr.length;
        arr.forEach(function (x, k) { if (order.indexOf(x) > order.indexOf(id) && k < pos) pos = k; });
        arr.splice(pos, 0, id);
      }
    } else if (i >= 0) {
      var j = act === "up" ? i - 1 : i + 1;
      if (j < 0 || j >= arr.length) return;
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    renderSections(); schedule();
  }

  /* ---------- meta / share cover ---------- */
  function absShare() {
    var b = (cfg.site.baseUrl || "").replace(/\/+$/, "");
    var img = (cfg.site.shareImage || "assets/share.jpg").replace(/^\/+/, "");
    return b ? b + "/" + img : "https://USERNAME.github.io/wedding-invite/" + img;
  }
  function metaText() {
    var s = cfg.site || {};
    return [
      "<title>" + esc(s.title) + "</title>",
      '<meta name="description" content="' + esc(s.description) + '">',
      '<meta property="og:title" content="' + esc(s.title) + '">',
      '<meta property="og:description" content="' + esc(s.description) + '">',
      '<meta property="og:image" content="' + esc(absShare()) + '">'
    ].join("\n");
  }
  function updateMeta() { document.getElementById("meta-code").textContent = metaText(); }
  function patchIndex(html) {
    var s = cfg.site || {};
    return html
      .replace(/<title>[\s\S]*?<\/title>/, "<title>" + esc(s.title) + "</title>")
      .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(s.description) + '">')
      .replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + esc(s.title) + '">')
      .replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + esc(s.description) + '">')
      .replace(/<meta property="og:image" content="[^"]*">/, '<meta property="og:image" content="' + esc(absShare()) + '">');
  }
  function tracked(x, text, y, font, fill, sp) {
    x.font = font; x.fillStyle = fill; x.textAlign = "left"; x.textBaseline = "middle";
    var chars = Array.from(text), w = chars.map(function (ch) { return x.measureText(ch).width; });
    var total = w.reduce(function (a, b) { return a + b; }, 0) + sp * (chars.length - 1);
    var left = 600 - total / 2;
    chars.forEach(function (ch, i) { x.fillText(ch, left, y); left += w[i] + sp; });
  }
  function generateCover() {
    var c = document.createElement("canvas"); c.width = c.height = 1200;
    var x = c.getContext("2d"), cp = cfg.copy || {}, w = cfg.wedding || {}, co = cfg.couple || {};
    x.fillStyle = "#F7F5EF"; x.fillRect(0, 0, 1200, 1200);
    x.strokeStyle = "#B08D57"; x.lineWidth = 2; x.strokeRect(60.5, 60.5, 1079, 1079);
    x.strokeStyle = "#CDBD9D"; x.lineWidth = 1; x.strokeRect(76.5, 76.5, 1047, 1047);
    x.textBaseline = "middle"; x.textAlign = "center";
    tracked(x, "WEDDING INVITATION", 160, "24px Georgia, serif", "#B08D57", 8);
    tracked(x, "No. 01  /  MMXXVII", 200, "18px Georgia, serif", "#8A867C", 4);
    x.strokeStyle = "#CDBD9D"; x.beginPath(); x.moveTo(460, 250); x.lineTo(740, 250); x.stroke();
    x.fillStyle = "#17171A"; x.font = '108px "Songti SC","SimSun",serif'; x.fillText(cp.title || "以爱为名", 600, 400);
    x.font = "46px Georgia, serif"; x.fillText(cp.titleEn || "In the name of love", 600, 490);
    x.strokeStyle = "#B08D57"; x.lineWidth = 2; x.beginPath(); x.moveTo(500, 570); x.lineTo(700, 570); x.stroke();
    x.fillStyle = "#17171A"; x.font = '52px "Songti SC","SimSun",serif'; x.fillText((co.groom || "") + "   &   " + (co.bride || ""), 600, 660);
    tracked(x, (co.groomEn || "") + "  ·  " + (co.brideEn || ""), 720, "20px Georgia, serif", "#8A867C", 5);
    x.fillStyle = "#8A867C"; x.font = '30px "Songti SC","SimSun",serif'; x.fillText(cp.invite || "", 600, 820);
    x.strokeStyle = "#CDBD9D"; x.lineWidth = 1; x.beginPath(); x.moveTo(300, 890); x.lineTo(900, 890); x.stroke();
    x.fillStyle = "#17171A"; x.font = "52px Georgia, serif"; x.fillText("2027.02.09", 600, 960);
    x.fillStyle = "#8A867C"; x.font = '24px "Songti SC","SimSun",serif'; x.fillText((w.lunar || "") + "  ·  " + (w.week || ""), 600, 1020);
    tracked(x, "THE FOURTH DAY OF LUNAR NEW YEAR", 1080, "16px Georgia, serif", "#8A867C", 4);
    state.coverData = c.toDataURL("image/jpeg", 0.9);
    toast("分享封面已生成，导出素材包时会写入 assets/share.jpg");
  }

  /* ---------- zip (store, no dependency) ---------- */
  var CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; }
    return t;
  })();
  function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zipStore(files) {
    var enc = new TextEncoder(), local = [], central = [], offset = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
      var lh = new Uint8Array(30 + name.length), lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true); lv.setUint16(10, 0, true); lv.setUint16(12, 23585, true);
      lv.setUint32(14, crc, true); lv.setUint32(18, size, true); lv.setUint32(22, size, true);
      lv.setUint16(26, name.length, true); lh.set(name, 30);
      local.push(lh, f.data);
      var ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true); cv.setUint16(14, 23585, true);
      cv.setUint32(16, crc, true); cv.setUint32(20, size, true); cv.setUint32(24, size, true);
      cv.setUint16(28, name.length, true); cv.setUint32(42, offset, true); ch.set(name, 46);
      central.push(ch);
      offset += lh.length + size;
    });
    var cdSize = central.reduce(function (a, b) { return a + b.length; }, 0);
    var eo = new Uint8Array(22), ev = new DataView(eo.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
    return new Blob(Array.prototype.concat.call(local, central, [eo]), { type: "application/zip" });
  }
  function dataToU8(d) {
    var b = atob(d.split(",")[1]), u = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  }
  function enc(s) { return new TextEncoder().encode(s); }
  async function fetchText(p) { try { var r = await fetch(p + "?t=" + Date.now()); return r.ok ? await r.text() : null; } catch (e) { return null; } }
  async function fetchBin(p) { try { var r = await fetch(p + "?t=" + Date.now()); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; } catch (e) { return null; } }

  async function exportZip() {
    var out = [], c = clone(cfg), enc2 = new TextEncoder();
    c.media = c.media || {};
    c.media.coverIndex = Math.min(Number(cfg.media.coverIndex) || 0, Math.max(state.photos.length - 1, 0));
    c.media.photos = state.photos.map(function (p, i) {
      var src = "";
      if (p._data) src = "assets/photos/photo-" + pad(i + 1) + (p._mime === "image/webp" ? ".webp" : ".jpg");
      else if (p.src) src = p.src;
      return { src: src, ratio: p.ratio || "portrait", caption: p.caption || "", captionEn: p.captionEn || "" };
    });
    if (state.audioURL && state.audioFile) { c.music = c.music || {}; c.music.src = "assets/music/" + safeName(state.audioFile.name); }
    out.push({ name: "config.js", data: enc2.encode("/* 全站唯一配置文件 · 由编辑台导出 */\nwindow.INVITE_CONFIG = " + JSON.stringify(c, null, 2) + ";\n") });
    state.photos.forEach(function (p, i) {
      if (p._data) out.push({ name: "assets/photos/photo-" + pad(i + 1) + (p._mime === "image/webp" ? ".webp" : ".jpg"), data: dataToU8(p._data) });
    });
    if (state.audioFile) out.push({ name: "assets/music/" + safeName(state.audioFile.name), data: new Uint8Array(await state.audioFile.arrayBuffer()) });
    if (state.coverData) out.push({ name: "assets/share.jpg", data: dataToU8(state.coverData) });
    else { var cur = await fetchBin("assets/share.jpg"); if (cur) out.push({ name: "assets/share.jpg", data: cur }); }
    var idx = await fetchText("index.html");
    if (idx) out.push({ name: "index.html", data: enc2.encode(patchIndex(idx)) });
    download(zipStore(out), "wedding-invite-export.zip");
    toast(idx ? "已导出：解压后覆盖项目文件，push 到 GitHub 即可发布" : "已导出（本地打开未含 index.html）：请用「复制 meta 片段」替换 head 中的分享信息");
  }

  /* ---------- wire up ---------- */
  state.photos = (cfg.media && cfg.media.photos || []).map(function (p) { return Object.assign({}, p); });
  fillForm(); updateMeta(); renderPhotos(); renderSections();

  document.addEventListener("input", onFormChange);
  document.addEventListener("change", onFormChange);
  document.getElementById("cover-select").addEventListener("change", function (e) { cfg.media.coverIndex = Number(e.target.value); renderPhotos(); schedule(); });
  document.getElementById("portrait-select").addEventListener("change", function (e) { cfg.portrait = cfg.portrait || {}; cfg.portrait.photoIndex = Number(e.target.value); renderPhotos(); schedule(); });

  document.getElementById("file-photos").addEventListener("change", async function (e) {
    var files = Array.prototype.slice.call(e.target.files);
    if (!files.length) return;
    toast("正在压缩 " + files.length + " 张照片…");
    state.photos = state.photos.filter(function (p) { return p._data || p.src; });
    for (var i = 0; i < files.length; i++) {
      try {
        var r = await compress(files[i]);
        state.photos.push({ src: "", _data: r.data, _mime: r.mime, ratio: r.ratio, caption: "", captionEn: "" });
      } catch (err) { toast(err.message); }
    }
    e.target.value = "";
    renderPhotos(); schedule(); toast("已加入 " + files.length + " 张照片，右侧可实时预览");
  });

  var plist = document.getElementById("photo-list");
  plist.addEventListener("click", function (e) {
    var b = e.target.closest("[data-photo]");
    if (b) photoAction(b.dataset.photo, Number(b.dataset.i));
  });
  plist.addEventListener("dragstart", function (e) {
    var it = e.target.closest(".ed-item"); if (!it) return;
    state.dragFrom = Number(it.dataset.i); it.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(state.dragFrom));
  });
  plist.addEventListener("dragend", function () { Array.prototype.forEach.call(plist.children, function (n) { n.classList.remove("dragging"); }); });
  plist.addEventListener("dragover", function (e) { e.preventDefault(); });
  plist.addEventListener("drop", function (e) {
    e.preventDefault();
    var it = e.target.closest(".ed-item");
    if (!it || state.dragFrom < 0) return;
    var to = Number(it.dataset.i), x = state.photos.splice(state.dragFrom, 1)[0];
    state.photos.splice(to, 0, x); state.dragFrom = -1;
    renderPhotos(); schedule();
  });

  var slist = document.getElementById("section-list");
  slist.addEventListener("change", function (e) { if (e.target.dataset.section) sectionAction("toggle", e.target.dataset.section); });
  slist.addEventListener("click", function (e) {
    var b = e.target.closest("[data-sec]"); if (!b) return;
    sectionAction(b.dataset.sec, b.closest(".ed-item").dataset.id);
  });

  document.getElementById("file-music").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    if (state.audioURL) URL.revokeObjectURL(state.audioURL);
    state.audioFile = f; state.audioURL = URL.createObjectURL(f);
    cfg.music.enabled = true;
    document.querySelector('[data-bool="music.enabled"]').checked = true;
    document.getElementById("music-stat").textContent = f.name + " · " + Math.round(f.size / 1024) + " KB";
    schedule(); toast("音频已加入，导出时会一并打包");
  });

  document.getElementById("btn-export").addEventListener("click", exportZip);
  document.getElementById("btn-cover").addEventListener("click", generateCover);
  document.getElementById("btn-refresh").addEventListener("click", function () { frame.contentWindow.location.reload(); });
  document.getElementById("btn-copy-meta").addEventListener("click", function () {
    var txt = metaText();
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast("meta 片段已复制"); }, function () { toast("复制失败，请手动选中上方文本"); });
    else {
      var ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); toast("meta 片段已复制"); } catch (err) { toast("复制失败，请手动选中上方文本"); }
      ta.remove();
    }
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-width]"), function (b) {
    b.addEventListener("click", function () {
      Array.prototype.forEach.call(document.querySelectorAll("[data-width]"), function (o) { o.classList.remove("active"); });
      b.classList.add("active");
      var w = Number(b.dataset.width);
      frame.classList.toggle("full", w === 0);
      frame.style.width = w ? w + "px" : "100%";
    });
  });
  frame.addEventListener("load", push);
  window.addEventListener("message", function (e) { if (e.data && e.data.type === "invite:ready") push(); });
  setTimeout(push, 400);
})();
