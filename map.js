// Animated cluster map. Clusters sit on a ring around a central hub; bots orbit inside them.
(function () {
  "use strict";
  var BM = window.BotMap, svg, gLinks, gClusters, gNodes, gFx, panel, nodes = [], clusters = [], W = 1000, H = 700, query = "", selected = null;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function size() { var r = svg.getBoundingClientRect(); W = Math.max(320, r.width); H = Math.max(320, r.height); svg.setAttribute("viewBox", "0 0 " + W + " " + H); }
  function nodeR(b) { return 5 + Math.min(9, Math.log2(1 + b.msgs_7d) * 1.4); }

  function layout(feed) {
    var cs = feed.clusters.filter(function (c) { return c.count > 0; });
    var m = Math.min(W, H);
    var rOf = function (c) { return Math.min(m * (0.045 + 0.028 * Math.sqrt(c.count)), m * 0.12); };
    var rmax = Math.max.apply(null, cs.map(rOf).concat([20])) + 18;
    var cx = W / 2, cy = H / 2 + 12, rx = Math.max(80, W / 2 - rmax - 20), ry = Math.max(60, H / 2 - rmax - 30);
    clusters = cs.map(function (c, i) {
      var a = -Math.PI / 2 + i * 2 * Math.PI / cs.length;
      return { c: c, x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a), r: rOf(c) };
    });
  }

  function build(feed) {
    size(); layout(feed);
    [gLinks, gClusters, gNodes].forEach(function (g) { g.textContent = ""; });
    var hub = BM.svg("g", {});
    hub.appendChild(BM.svg("circle", { cx: W / 2, cy: H / 2 + 12, r: 26, fill: "url(#hubg)" }));
    hub.appendChild(BM.svg("circle", { cx: W / 2, cy: H / 2 + 12, r: 11, fill: "#e2e8f0" }));
    var ht = BM.svg("text", { x: W / 2, y: H / 2 + 54, "text-anchor": "middle", "class": "cl-label" }); ht.textContent = "Lakshmi"; hub.appendChild(ht);
    gClusters.appendChild(hub);
    var byC = {};
    clusters.forEach(function (k) {
      byC[k.c.id] = k;
      gLinks.appendChild(BM.svg("line", { x1: W / 2, y1: H / 2 + 12, x2: k.x, y2: k.y, stroke: k.c.color, "stroke-opacity": 0.18, "stroke-width": 1.2, "stroke-dasharray": "3 5" }));
      gClusters.appendChild(BM.svg("circle", { cx: k.x, cy: k.y, r: k.r + 18, fill: k.c.color, "fill-opacity": 0.05, stroke: k.c.color, "stroke-opacity": 0.35 }));
      var t = BM.svg("text", { x: k.x, y: k.y - k.r - 26, "text-anchor": "middle", "class": "cl-label" }); t.textContent = k.c.label; gClusters.appendChild(t);
      var n = BM.svg("text", { x: k.x, y: k.y - k.r - 12, "text-anchor": "middle", "class": "cl-count" }); n.textContent = k.c.count + (k.c.count === 1 ? " bot" : " bots"); gClusters.appendChild(n);
    });
    nodes = [];
    var idx = {};
    feed.bots.forEach(function (b) {
      var k = byC[b.cluster]; if (!k) return;
      var members = feed.bots.filter(function (x) { return x.cluster === b.cluster; });
      var i = members.indexOf(b), m = members.length;
      var g = BM.svg("g", { "class": "node", tabindex: 0, role: "button" });
      g.setAttribute("aria-label", b.name);
      var r = nodeR(b), col = k.c.color;
      if (b.status === "active" || b.status === "recent") {
        var ring = BM.svg("circle", { r: r, stroke: col, "stroke-width": 2, "class": "ring" });
        if (b.status === "recent") ring.style.animationDuration = "4.5s";
        g.appendChild(ring);
      }
      var op = { active: 1, recent: 0.95, idle: 0.75, dormant: 0.45, "new": 0.6 }[b.status];
      g.appendChild(BM.svg("circle", { r: r, fill: col, "fill-opacity": op, "class": "core", filter: b.status === "active" ? "url(#glow)" : "" }));
      var lab = BM.svg("text", { "class": "node-label", "text-anchor": "middle", y: r + 12 }); lab.textContent = b.short.length > 22 ? b.short.slice(0, 21) + "…" : b.short;
      g.appendChild(lab);
      g.addEventListener("click", function () { show(b.id); });
      g.addEventListener("keydown", function (e) { if (e.key === "Enter") show(b.id); });
      gNodes.appendChild(g);
      var orbit = m === 1 ? 0 : k.r * (m > 6 ? 0.85 : 0.75);
      var node = { b: b, g: g, k: k, a0: (i / m) * 2 * Math.PI, orbit: orbit, speed: (m > 1 ? 0.00004 : 0) * (i % 2 ? 1 : 1), x: k.x, y: k.y };
      nodes.push(node); idx[b.id] = node;
    });
    BM._nodeIdx = idx;
    applySearch();
  }

  function frame(t) {
    nodes.forEach(function (n) {
      var a = n.a0 + (reduce ? 0 : t * n.speed);
      n.x = n.k.x + n.orbit * Math.cos(a); n.y = n.k.y + n.orbit * Math.sin(a) * 0.9;
      n.g.setAttribute("transform", "translate(" + n.x.toFixed(1) + "," + n.y.toFixed(1) + ")");
    });
    requestAnimationFrame(frame);
  }

  function ping(id, color) {
    var n = BM._nodeIdx && BM._nodeIdx[id]; if (!n) return;
    var c = BM.svg("circle", { cx: n.x, cy: n.y, r: 8, stroke: color, "class": "ping" });
    gFx.appendChild(c); setTimeout(function () { c.remove(); }, 1700);
    if (reduce) return;
    var dot = BM.svg("circle", { r: 3.2, fill: color }); gFx.appendChild(dot);
    var t0 = performance.now();
    (function step(now) {
      var p = Math.min(1, (now - t0) / 1400);
      dot.setAttribute("cx", n.x + (W / 2 - n.x) * p); dot.setAttribute("cy", n.y + (H / 2 + 12 - n.y) * p);
      dot.setAttribute("opacity", 1 - p * 0.6);
      if (p < 1) requestAnimationFrame(step); else dot.remove();
    })(t0);
  }

  function show(id) {
    var b = BM.botById[id]; if (!b) return; selected = id;
    var c = BM.clusterById[b.cluster];
    panel.textContent = "";
    var x = BM.el("button", "x", "×"); x.setAttribute("aria-label", "Close"); x.addEventListener("click", function () { panel.className = "panel"; selected = null; }); panel.appendChild(x);
    panel.appendChild(BM.el("h2", null, b.name));
    var badge = BM.el("span", "badge " + b.status, BM.statusText[b.status]); panel.appendChild(badge);
    panel.appendChild(BM.el("p", "role", b.role || "No role description"));
    var dl = BM.el("dl");
    [["Group", c ? c.label : ""], ["Last active", BM.time(b.last_active_ms) + " (" + BM.ago(b.last_active_ms) + ")"], ["First seen", BM.time(b.first_seen_ms)],
     ["Last 24 h", b.requests_24h + " requests · " + b.replies_24h + " replies"], ["Last 7 days", b.msgs_7d + " messages"], ["All time", b.msgs_total + " messages"]]
      .forEach(function (p) { dl.appendChild(BM.el("dt", null, p[0])); dl.appendChild(BM.el("dd", null, p[1])); });
    panel.appendChild(dl);
    panel.className = "panel show";
  }

  function applySearch() {
    var hits = 0;
    nodes.forEach(function (n) {
      var m = BM.matches(n.b, query);
      if (m && query) hits++;
      n.g.setAttribute("class", "node" + (query ? (m ? " hit" : " dim") : ""));
    });
    var h = document.getElementById("hits"); if (h) h.textContent = query ? hits + " match" + (hits === 1 ? "" : "es") : "";
  }

  function onFeed(feed, first, prev) {
    build(feed);
    if (selected) show(selected);
    if (prev) {
      var seen = {}; prev.ticker.forEach(function (t) { seen[t.bot + t.t] = 1; });
      feed.ticker.forEach(function (t, i) {
        if (!seen[t.bot + t.t]) { var c = BM.clusterById[(BM.botById[t.bot] || {}).cluster]; setTimeout(function () { ping(t.bot, c ? c.color : "#fff"); }, i * 400); }
      });
    } else {
      // On first load, replay the 6 most recent events so the map visibly comes alive.
      feed.ticker.slice(0, 6).reverse().forEach(function (t, i) {
        var c = BM.clusterById[(BM.botById[t.bot] || {}).cluster];
        setTimeout(function () { ping(t.bot, c ? c.color : "#fff"); }, 600 + i * 700);
      });
    }
  }
  onFeed.search = function (q) { query = q; applySearch(); };
  onFeed.tick = function () { if (selected) show(selected); };

  document.addEventListener("DOMContentLoaded", function () {
    svg = document.getElementById("map"); panel = document.getElementById("panel");
    var defs = BM.svg("defs", {});
    var f = BM.svg("filter", { id: "glow", x: "-100%", y: "-100%", width: "300%", height: "300%" });
    f.appendChild(BM.svg("feGaussianBlur", { stdDeviation: 3.5, result: "b" }));
    var mg = BM.svg("feMerge", {}); mg.appendChild(BM.svg("feMergeNode", { "in": "b" })); mg.appendChild(BM.svg("feMergeNode", { "in": "SourceGraphic" })); f.appendChild(mg);
    defs.appendChild(f);
    var rg = BM.svg("radialGradient", { id: "hubg" });
    rg.appendChild(BM.svg("stop", { offset: "0%", "stop-color": "#38bdf8", "stop-opacity": 0.55 }));
    rg.appendChild(BM.svg("stop", { offset: "100%", "stop-color": "#38bdf8", "stop-opacity": 0 }));
    defs.appendChild(rg); svg.appendChild(defs);
    gLinks = BM.svg("g", {}); gClusters = BM.svg("g", {}); gFx = BM.svg("g", {}); gNodes = BM.svg("g", {});
    [gLinks, gClusters, gFx, gNodes].forEach(function (g) { svg.appendChild(g); });
    BM.onFeed(onFeed);
    window.addEventListener("resize", function () { if (BM.feed) build(BM.feed); });
    requestAnimationFrame(frame);
  });
})();
