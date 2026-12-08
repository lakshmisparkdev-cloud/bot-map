// Card list grouped by cluster, with search.
(function () {
  "use strict";
  var BM = window.BotMap, root, query = "";
  function render(feed) {
    root.textContent = "";
    var shown = 0;
    feed.clusters.forEach(function (c) {
      var bots = feed.bots.filter(function (b) { return b.cluster === c.id && BM.matches(b, query); });
      if (!bots.length) return;
      var g = BM.el("section", "group");
      var h = BM.el("h3"); var sw = BM.el("i"); sw.style.background = c.color; h.appendChild(sw);
      h.appendChild(document.createTextNode(c.label + " · " + bots.length)); g.appendChild(h);
      var grid = BM.el("div", "grid");
      bots.forEach(function (b) {
        shown++;
        var card = BM.el("article", "card"); card.style.borderLeftColor = c.color;
        card.appendChild(BM.el("h4", null, b.name));
        card.appendChild(BM.el("p", null, b.role || "No role description"));
        var meta = BM.el("div", "meta");
        meta.appendChild(BM.el("span", "badge " + b.status, BM.statusText[b.status]));
        var when = BM.el("span", null, BM.ago(b.last_active_ms)); when.title = BM.time(b.last_active_ms); meta.appendChild(when);
        card.appendChild(meta);
        var m2 = BM.el("div", "meta");
        m2.appendChild(BM.el("span", null, b.msgs_24h + " msgs 24h · " + b.msgs_7d + " 7d"));
        m2.appendChild(BM.el("span", null, b.last_active_ms ? BM.time(b.last_active_ms) : ""));
        card.appendChild(m2);
        grid.appendChild(card);
      });
      g.appendChild(grid); root.appendChild(g);
    });
    if (!shown) root.appendChild(BM.el("div", "empty", query ? "No bots match that search." : "No bots yet."));
    var hEl = document.getElementById("hits"); if (hEl) hEl.textContent = query ? shown + " match" + (shown === 1 ? "" : "es") : "";
  }
  function onFeed(feed) { render(feed); }
  onFeed.search = function (q) { query = q; if (BM.feed) render(BM.feed); };
  onFeed.tick = function () { render(BM.feed); };
  document.addEventListener("DOMContentLoaded", function () { root = document.getElementById("list"); BM.onFeed(onFeed); });
})();
