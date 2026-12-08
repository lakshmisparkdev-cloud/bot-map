// Shared helpers. All feed text is inserted with textContent only, never as markup.
(function () {
  "use strict";
  var CFG = window.BOT_MAP_CONFIG;
  var listeners = [];
  var BM = window.BotMap = { feed: null, clusterById: {}, botById: {} };

  BM.el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = String(text);
    return e;
  };
  BM.svg = function (tag, attrs) {
    var e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };
  var fmt = new Intl.DateTimeFormat("en-US", { timeZone: CFG.DISPLAY_TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  var fmtT = new Intl.DateTimeFormat("en-US", { timeZone: CFG.DISPLAY_TZ, hour: "numeric", minute: "2-digit" });
  BM.time = function (ms) { return ms ? fmt.format(new Date(ms)) + " " + CFG.DISPLAY_TZ_ABBR : "never"; };
  BM.clock = function (ms) { return fmtT.format(new Date(ms)) + " " + CFG.DISPLAY_TZ_ABBR; };
  BM.ago = function (ms) {
    if (!ms) return "no activity yet";
    var s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + " min ago";
    if (s < 86400) return Math.floor(s / 3600) + " h ago";
    var d = Math.floor(s / 86400);
    return d + (d === 1 ? " day ago" : " days ago");
  };
  BM.statusText = { active: "Active now", recent: "Active today", idle: "This week", dormant: "Quiet", "new": "New" };
  BM.onFeed = function (fn) { listeners.push(fn); if (BM.feed) fn(BM.feed, true); };
  BM.matches = function (b, q) {
    if (!q) return true;
    q = q.toLowerCase();
    var c = BM.clusterById[b.cluster];
    return (b.name + " " + b.role + " " + (c ? c.label : "")).toLowerCase().indexOf(q) >= 0;
  };

  function setLive(state, text) {
    var d = document.getElementById("live-dot"), t = document.getElementById("live-text");
    if (d) d.className = "dot " + state;
    if (t) t.textContent = text;
  }
  function stats(feed) {
    var s = document.getElementById("stats");
    if (!s) return;
    s.textContent = "";
    [["bots", feed.bot_count], ["active today", feed.totals.active_24h], ["messages 24h", feed.totals.msgs_24h]].forEach(function (p) {
      var span = BM.el("span"); span.appendChild(BM.el("b", null, p[1])); span.appendChild(document.createTextNode(" " + p[0])); s.appendChild(span);
    });
  }
  function ticker(feed) {
    var tr = document.getElementById("ticker-track");
    if (!tr) return;
    tr.textContent = "";
    var items = feed.ticker.length ? feed.ticker : [];
    if (!items.length) { tr.appendChild(BM.el("span", "tick", "No activity in the last 48 hours")); tr.style.animation = "none"; return; }
    for (var rep = 0; rep < 2; rep++) items.forEach(function (t) {
      var b = BM.botById[t.bot]; if (!b) return;
      var c = BM.clusterById[b.cluster];
      var s = BM.el("span", "tick");
      var sw = BM.el("i", "sw"); sw.style.background = c ? c.color : "#94a3b8"; s.appendChild(sw);
      s.appendChild(BM.el("b", null, b.short));
      s.appendChild(document.createTextNode(" " + t.label + (t.n > 1 ? " ×" + t.n : "") + " · " + BM.clock(t.t)));
      tr.appendChild(s);
    });
  }
  function apply(feed) {
    var prev = BM.feed;
    BM.feed = feed; BM.clusterById = {}; BM.botById = {};
    feed.clusters.forEach(function (c) { BM.clusterById[c.id] = c; });
    feed.bots.forEach(function (b) { BM.botById[b.id] = b; });
    stats(feed); ticker(feed);
    var age = Date.now() - feed.generated_at_ms;
    if (age > 3 * 3600e3) setLive("down", "Feed stale · updated " + BM.time(feed.generated_at_ms));
    else if (age > 30 * 60e3) setLive("stale", "Updated " + BM.time(feed.generated_at_ms));
    else setLive("", "Live · updated " + BM.clock(feed.generated_at_ms));
    listeners.forEach(function (fn) { try { fn(feed, !prev, prev); } catch (e) { console.error(e); } });
  }
  function valid(f) {
    return f && f.schema === 1 && Array.isArray(f.bots) && Array.isArray(f.clusters) && Array.isArray(f.ticker) && f.totals;
  }
  function poll() {
    fetch(CFG.FEED_URL + "?t=" + Date.now(), { cache: "no-store", credentials: "omit" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (f) { if (!valid(f)) throw new Error("bad feed"); apply(f); })
      .catch(function () { if (!BM.feed) setLive("down", "Feed unavailable"); });
  }
  document.addEventListener("DOMContentLoaded", function () {
    var q = document.getElementById("q");
    if (q) q.addEventListener("input", function () { listeners.forEach(function (fn) { if (fn.search) fn.search(q.value.trim()); }); });
    poll();
    setInterval(poll, (CFG.POLL_SECONDS || 60) * 1000);
    setInterval(function () { if (BM.feed) listeners.forEach(function (fn) { if (fn.tick) fn.tick(); }); }, 30000);
  });
})();
