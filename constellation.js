// Constellation: each bot is a star; brightness = recency, size = 7-day activity,
// grouped into constellations by cluster with faint connecting lines. Canvas, no text from feed in HTML.
(function () {
  "use strict";
  var BM = window.BotMap, cv, ctx, tip, stars = [], bg = [], W = 0, H = 0, dpr = 1, query = "", flashes = [];
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function rnd(seed) { var x = Math.sin(seed) * 10000; return x - Math.floor(x); }
  function hash(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100003; return h; }
  function resize() {
    dpr = window.devicePixelRatio || 1; var r = cv.getBoundingClientRect(); W = r.width; H = r.height;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bg = []; for (var i = 0; i < 220; i++) bg.push({ x: rnd(i + 1) * W, y: rnd(i + 99) * H, r: rnd(i + 7) * 1.1 + 0.2, p: rnd(i + 3) * 6.28 });
    if (BM.feed) place(BM.feed);
  }
  function place(feed) {
    var cs = feed.clusters.filter(function (c) { return c.count > 0; });
    var cols = Math.ceil(Math.sqrt(cs.length * W / Math.max(H, 1))), rows = Math.ceil(cs.length / cols);
    stars = [];
    cs.forEach(function (c, i) {
      var cx = (i % cols + 0.5) * W / cols, cy = (Math.floor(i / cols) + 0.5) * H / rows;
      var spread = Math.min(W / cols, H / rows) * 0.33;
      var mem = feed.bots.filter(function (b) { return b.cluster === c.id; });
      mem.forEach(function (b, j) {
        var h = hash(b.id), a = -Math.PI / 2 + j * 2 * Math.PI / mem.length + (rnd(h) - 0.5) * 0.5;
        var rr = mem.length === 1 ? 0 : spread * (0.7 + 0.3 * rnd(h + 5));
        stars.push({ b: b, c: c, cx: cx, cy: cy, x: cx + rr * Math.cos(a) * 1.25, y: cy + rr * Math.sin(a), ph: rnd(h + 9) * 6.28 });
      });
    });
  }
  function bright(b) {
    if (!b.last_active_ms) return 0.25;
    var hrs = (Date.now() - b.last_active_ms) / 3600e3;
    return Math.max(0.25, Math.min(1, 1.05 - Math.log10(1 + hrs) / 3.2));
  }
  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    bg.forEach(function (s) { ctx.globalAlpha = 0.25 + 0.25 * Math.sin(s.p + (reduce ? 0 : t / 1400)); ctx.fillStyle = "#cbd5e1"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.29); ctx.fill(); });
    var by = {};
    stars.forEach(function (s) { (by[s.c.id] = by[s.c.id] || []).push(s); });
    Object.keys(by).forEach(function (k) {
      var g = by[k]; ctx.globalAlpha = 0.22; ctx.strokeStyle = g[0].c.color; ctx.lineWidth = 1;
      ctx.beginPath(); g.forEach(function (s, i) { if (i) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y); }); if (g.length > 2) ctx.closePath(); ctx.stroke();
      ctx.globalAlpha = 0.85; ctx.fillStyle = g[0].c.color; ctx.font = "600 13px system-ui,sans-serif"; ctx.textAlign = "center";
      ctx.fillText(g[0].c.label, g[0].cx, Math.min.apply(null, g.map(function (s) { return s.y; })) - 22);
    });
    stars.forEach(function (s) {
      var b = s.b, br = bright(b), hit = !query || BM.matches(b, query);
      var r = 2.5 + Math.min(7, Math.log2(1 + b.msgs_7d) * 1.1);
      var tw = reduce ? 1 : 0.85 + 0.15 * Math.sin(s.ph + t / (b.status === "active" ? 250 : 900));
      ctx.globalAlpha = (hit ? 1 : 0.12) * br * tw;
      var grd = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 4);
      grd.addColorStop(0, "#ffffff"); grd.addColorStop(0.25, s.c.color); grd.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(s.x, s.y, r * 4, 0, 6.29); ctx.fill();
      ctx.globalAlpha = hit ? 0.9 : 0.15; ctx.fillStyle = "#cbd5e1"; ctx.font = "11px system-ui,sans-serif"; ctx.textAlign = "center";
      ctx.fillText(b.short.length > 22 ? b.short.slice(0, 21) + "…" : b.short, s.x, s.y + r + 14);
    });
    flashes = flashes.filter(function (f) { return t - f.t0 < 1600; });
    flashes.forEach(function (f) {
      var p = (t - f.t0) / 1600; ctx.globalAlpha = 1 - p; ctx.strokeStyle = f.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(f.s.x, f.s.y, 6 + p * 40, 0, 6.29); ctx.stroke();
    });
    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  }
  function flash(id) { var s = stars.filter(function (x) { return x.b.id === id; })[0]; if (s) flashes.push({ s: s, color: s.c.color, t0: performance.now() }); }
  function onFeed(feed, first, prev) {
    place(feed);
    var list = prev ? feed.ticker.filter(function (t) { return !prev.ticker.some(function (p) { return p.bot === t.bot && p.t === t.t; }); }) : feed.ticker.slice(0, 6);
    list.forEach(function (t, i) { setTimeout(function () { flash(t.bot); }, 500 + i * 600); });
  }
  onFeed.search = function (q) { query = q; };
  document.addEventListener("DOMContentLoaded", function () {
    cv = document.getElementById("sky"); ctx = cv.getContext("2d"); tip = document.getElementById("tip");
    resize(); window.addEventListener("resize", resize);
    cv.addEventListener("mousemove", function (e) {
      var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = null, bd = 400;
      stars.forEach(function (s) { var d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y); if (d < bd) { bd = d; best = s; } });
      if (!best) { tip.style.display = "none"; return; }
      tip.textContent = "";
      tip.appendChild(BM.el("b", null, best.b.name)); tip.appendChild(BM.el("div", null, best.c.label));
      tip.appendChild(BM.el("div", null, BotMap.statusText[best.b.status] + " · " + BM.ago(best.b.last_active_ms)));
      tip.appendChild(BM.el("div", null, best.b.msgs_7d + " messages in 7 days"));
      tip.style.display = "block"; tip.style.left = Math.min(W - 270, x + 14) + "px"; tip.style.top = (y + 14) + "px";
    });
    cv.addEventListener("mouseleave", function () { tip.style.display = "none"; });
    BM.onFeed(onFeed);
    requestAnimationFrame(draw);
  });
})();
