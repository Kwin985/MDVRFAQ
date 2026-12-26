/* MDVR FAQ - MPA 增强脚本 (无 hash 路由, 真实链接导航)
 * 负责: 主题切换 / 移动端侧边栏 / 侧边栏折叠 / 搜索 / 图片灯箱 / 回到顶部
 */
(function () {
  "use strict";

  // ---------- 主题 ----------
  var themeBtn = document.getElementById("themeBtn");
  var themeMeta = document.getElementById("themeColorMeta");
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    if (themeMeta) themeMeta.setAttribute("content", t === "dark" ? "#0f172a" : "#ffffff");
    try { localStorage.setItem("theme", t); } catch (e) {}
  }
  // 初始化 theme-color（与当前主题一致，避免深色模式顶栏仍为白）
  if (themeMeta) {
    themeMeta.setAttribute("content", document.documentElement.getAttribute("data-theme") === "dark" ? "#0f172a" : "#ffffff");
  }
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
      applyTheme(cur === "dark" ? "light" : "dark");
    });
  }

  // ---------- 移动端侧边栏 ----------
  var menuToggle = document.getElementById("menuToggle");
  var searchToggle = document.getElementById("searchToggle");
  var sidebar = document.getElementById("sidebar");
  var overlay = document.getElementById("sidebarOverlay");

  function openSidebar(focusSearch) {
    if (sidebar) sidebar.classList.add("open");
    if (overlay) overlay.classList.add("visible");
    document.body.classList.add("sidebar-open");
    if (focusSearch) {
      var si = document.getElementById("searchInput");
      if (si) setTimeout(function () { si.focus(); }, 260);
    }
  }
  function closeSidebar() {
    if (sidebar) sidebar.classList.remove("open");
    if (overlay) overlay.classList.remove("visible");
    document.body.classList.remove("sidebar-open");
  }
  if (menuToggle && sidebar) {
    menuToggle.addEventListener("click", function () {
      if (sidebar.classList.contains("open")) closeSidebar();
      else openSidebar(false);
    });
    if (overlay) overlay.addEventListener("click", closeSidebar);
    // 点击正文链接后关闭(移动端)
    sidebar.addEventListener("click", function (e) {
      if (e.target.closest("a")) closeSidebar();
    });
  }
  // 移动端：搜索按钮直接打开侧边栏并聚焦搜索框
  if (searchToggle && sidebar) {
    searchToggle.addEventListener("click", function () {
      openSidebar(true);
    });
  }

  // ---------- 侧边栏折叠 ----------
  document.querySelectorAll(".nav-tree-toggle").forEach(function (t) {
    function toggle() {
      t.classList.toggle("collapsed");
      var child = t.nextElementSibling;
      if (child && child.classList.contains("nav-tree-children")) child.classList.toggle("collapsed");
    }
    t.addEventListener("click", toggle);
    t.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
    });
  });

  // ---------- 图片灯箱 ----------
  var lightbox = document.getElementById("lightbox");
  var lightboxImg = document.getElementById("lightboxImg");
  var lightboxClose = document.getElementById("lightboxClose");
  if (lightbox) {
    document.querySelectorAll(".article-content").forEach(function (ac) {
      ac.addEventListener("click", function (e) {
        var img = e.target.closest("img");
        if (img && !img.classList.contains("img-broken")) {
          lightboxImg.src = img.src;
          lightboxImg.alt = img.alt || "";
          lightbox.classList.add("open");
        }
      });
    });
    function closeLb() { lightbox.classList.remove("open"); lightboxImg.src = ""; }
    lightboxClose.addEventListener("click", closeLb);
    lightbox.addEventListener("click", function (e) { if (e.target === lightbox) closeLb(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeLb(); });
  }

  // ---------- 回到顶部 ----------
  var backToTop = document.getElementById("backToTop");
  if (backToTop) {
    window.addEventListener("scroll", function () {
      backToTop.classList.toggle("visible", window.scrollY > 400);
    });
    backToTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
  }

  // ---------- 搜索（构建期索引 /search/<section>.json + /search/quick.json）----------
  var searchInput = document.getElementById("searchInput");
  var searchClear = document.getElementById("searchClear");
  var searchResults = document.getElementById("searchResults");
  var SEARCH_SECTIONS = ["zh_docs", "en_docs", "zh_videos", "en_videos", "extra"];
  var SEARCH_PATHS = { zh_docs: "/zh/docs/", en_docs: "/en/docs/", zh_videos: "/zh/videos/", en_videos: "/en/videos/" };
  var SEARCH_LABEL = {
    zh_docs: "文档", en_docs: "Docs", zh_videos: "视频", en_videos: "Videos",
    guides: "指南", guides_en: "Guide", templates: "模板", templates_en: "Template",
    downloads: "下载", downloads_en: "Download"
  };
  // 查询扩展（同义词）：命中后自动扩成一组成员，降低「说法不同搜不到」的漏检
  var SEARCH_SYN = [
    ["无法上线", "不上线", "掉线", "离线", "无法连接", "不在线"],
    ["掉线", "不上线", "离线", "无法上线"],
    ["不录像", "没录像", "无录像", "录像丢失", "无法录像"],
    ["不显示", "无显示", "无画面", "黑屏"],
    ["黑屏", "无画面", "无显示"],
    ["扫码", "二维码", "qr code", "qr", "scan"],
    ["二维码", "扫码", "qr code", "qr"],
    ["唤醒", "待机", "低功耗", "standby", "wake"],
    ["待机", "唤醒", "低功耗", "standby"],
    ["升级", "固件", "firmware", "upgrade"],
    ["端口", "server port", "port"],
    ["盲区", "bsd"],
    ["注册", "上线", "registration"],
    ["offline", "not online", "disconnect", "无法上线", "掉线"],
    ["not recording", "no recording", "missing footage", "不录像"],
    ["qr", "qr code", "scan", "扫码"],
    ["qr code", "qr", "scan", "扫码"],
    ["standby", "wake", "low-power", "唤醒", "待机"],
    ["wake-up", "wake", "standby", "唤醒"],
    ["firmware", "upgrade", "固件", "升级"],
    ["port", "server port", "端口"],
    ["registration", "register", "注册"],
    ["sd", "sd卡", "存储卡", "内存卡", "tf卡"],
    ["tf卡", "tf card", "sd卡", "存储卡", "内存卡"],
    ["存储卡", "sd卡", "内存卡", "tf卡", "硬盘"],
    ["硬盘", "hdd", "磁盘", "存储"],
    ["808", "jt/t 808", "部标", "部标平台", "jt808"],
    ["4g", "sim卡", "流量卡", "物联网卡", "sim"],
    ["gps", "北斗", "定位", "卫星"],
    ["定位", "gps", "北斗", "卫星"],
    ["倒车", "后视", "倒车影像", "rear view"],
    ["对讲", "ptt", "手台", "intercom"],
    ["串口", "rs232", "rs485", "232", "485", "serial"],
    ["超速", "速度报警", "速度", "speed"],
    ["sos", "劫警", "紧急报警", "emergency"],
    ["温度", "冷链", "温感", "temperature"],
    ["ota", "upgrade", "firmware", "升级"]
  ];
  var SEARCH_HISTORY_KEY = "mdvr-search-history";
  var IS_SEARCH_PAGE = !!document.getElementById("searchPageFlag");
  var searchIndex = null, searchLoading = null, searchQuick = null;
  var searchSeq = 0, searchTimer = 0, activeIdx = -1, lastHits = [];

  function escHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function normText(s) {
    s = String(s == null ? "" : s).toLowerCase();
    s = s.replace(/[\uFF01-\uFF5E]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
    }).replace(/\u3000/g, " ");
    s = s.replace(/[\u00b7\u2014\u2018\u2019\u201c\u201d\u2026\u3000-\u303f\uff00-\uffef]/g, " ");
    s = s.replace(/[,.;:!?()[\]{}<>"'`~@#$%^&*+=|\\\/_-]/g, " ");
    return s.replace(/\s+/g, " ").trim();
  }
  function expandToken(tok) {
    var out = [tok], g, i;
    for (g = 0; g < SEARCH_SYN.length; g++) {
      var head = SEARCH_SYN[g][0];
      if (tok.indexOf(head) !== -1 || (head.length >= 2 && tok.length >= 4 && head.indexOf(tok) !== -1)) {
        for (i = 0; i < SEARCH_SYN[g].length; i++) if (out.indexOf(SEARCH_SYN[g][i]) === -1) out.push(SEARCH_SYN[g][i]);
      }
    }
    return out;
  }
  function isZhPage() { return document.documentElement.lang.indexOf("zh") === 0; }
  function itemLangOf(section) {
    if (section === "en_docs" || section === "en_videos" || section === "products_en" || section === "guides_en" ||
        section === "templates_en" || section === "downloads_en" || section === "tools_en" || section === "topics_en") return "en";
    return "zh";
  }
  function getSearchIndex() {
    if (searchIndex) return Promise.resolve(searchIndex);
    if (searchLoading) return searchLoading;
    searchLoading = Promise.all(SEARCH_SECTIONS.map(function (s) {
      return fetch("/search/" + s + ".json").then(function (r) { return r.json(); });
    })).then(function (arrs) {
      var flat = [];
      arrs.forEach(function (arr) { flat = flat.concat(arr); });
      searchIndex = flat.map(function (it) {
        return { raw: it, t: normText(it.title), c: normText(it.cat), x: normText(it.text) };
      });
      return searchIndex;
    }).catch(function (e) { searchLoading = null; throw e; });
    return searchLoading;
  }
  function getQuick() {
    if (searchQuick) return Promise.resolve(searchQuick);
    return fetch("/search/quick.json").then(function (r) { return r.json(); }).then(function (d) {
      searchQuick = d; return d;
    }).catch(function () { return { hot: {}, recent: [] }; });
  }
  function highlight(text, rawTokens) {
    var raw = String(text || ""), lower = raw.toLowerCase(), ranges = [];
    rawTokens.forEach(function (tok) {
      if (!tok) return;
      var t = String(tok).toLowerCase(), from = 0, idx;
      while ((idx = lower.indexOf(t, from)) !== -1) {
        ranges.push([idx, idx + t.length]);
        from = idx + t.length;
      }
    });
    if (!ranges.length) return escHtml(raw);
    ranges.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; });
    var merged = [];
    ranges.forEach(function (r) {
      if (merged.length && r[0] <= merged[merged.length - 1][1]) {
        merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], r[1]);
      } else merged.push([r[0], r[1]]);
    });
    var out = "", pos = 0;
    merged.forEach(function (r) {
      out += escHtml(raw.slice(pos, r[0])) + '<span class="search-result-highlight">' + escHtml(raw.slice(r[0], r[1])) + "</span>";
      pos = r[1];
    });
    return out + escHtml(raw.slice(pos));
  }
  function makeSnippet(hit, rawTokens) {
    var raw = String(hit.raw.text || ""), lower = raw.toLowerCase(), pos = -1;
    for (var i = 0; i < rawTokens.length && pos === -1; i++) pos = lower.indexOf(String(rawTokens[i]).toLowerCase());
    if (pos === -1) return highlight(raw.slice(0, 84), rawTokens);
    var start = Math.max(0, pos - 28), end = Math.min(raw.length, pos + 72);
    return (start > 0 ? "…" : "") + highlight(raw.slice(start, end), rawTokens) + (end < raw.length ? "…" : "");
  }
  function scoreHit(hit, groups, q) {
    var sc = 0, allHit = true, anyHit = false;
    for (var g = 0; g < groups.length; g++) {
      var gs = groups[g], best = -1;
      for (var a = 0; a < gs.length; a++) {
        var tok = gs[a], inT = hit.t.indexOf(tok) !== -1, inC = hit.c.indexOf(tok) !== -1, inX = hit.x.indexOf(tok) !== -1;
        if (!inT && !inC && !inX) continue;
        var s = 0;
        if (inT) {
          s = 46 + (hit.t === tok ? 60 : 0) + (hit.t.indexOf(tok) === 0 ? 6 : 0);
          s += Math.round(30 * Math.min(1, tok.length / Math.max(4, hit.t.length)));
        } else if (inC) s = 20;
        else {
          var pos = hit.x.indexOf(tok);
          s = 7 + Math.max(0, 4 - Math.floor(pos / 400));
          var cnt = 0, f = 0;
          while (cnt < 3 && (pos = hit.x.indexOf(tok, f)) !== -1) { cnt++; f = pos + tok.length; }
          s += cnt;
        }
        if (s > best) best = s;
      }
      if (best < 0) allHit = false;
      else { anyHit = true; sc += best; }
    }
    if (!anyHit) return null;
    if (allHit) {
      if (hit.t.indexOf(q) !== -1) sc += 50;
      if (hit.t === q) sc += 80;
    } else if (groups.length > 1) {
      sc = Math.round(sc * 0.4);
    }
    return sc;
  }
  function renderHits(hits, raw, rawTokens, total) {
    activeIdx = -1;
    lastHits = hits.map(function (h) {
      var it = h.hit.raw;
      return { href: it.path || ((SEARCH_PATHS[it.section] || "/zh/docs/") + it.id + "/") };
    });
    if (!hits.length) {
      searchResults.innerHTML = '<div class="search-empty">' +
        (isZhPage() ? "没有找到和「" + escHtml(raw) + "」相关的结果" : "No results for “" + escHtml(raw) + "”") +
        '<div class="search-empty-tip">' + (isZhPage() ? "试试更短的关键词，或点下方热门搜索" : "Try a shorter keyword, or tap a popular search below") + "</div></div>";
      renderChips();
      searchResults.style.display = "block";
      return;
    }
    var html = '<div class="search-result-count">' +
      (isZhPage()
        ? "找到 " + total + " 条结果" + (total > hits.length ? "，显示前 " + hits.length + " 条" : "")
        : total + " results" + (total > hits.length ? ", showing top " + hits.length : "")) +
      "</div>";
    html += hits.map(function (h, i) {
      var it = h.hit.raw;
      return '<div class="search-result-item" role="option" aria-selected="false" data-idx="' + i + '" data-href="' + (it.path || ((SEARCH_PATHS[it.section] || "/zh/docs/") + it.id + "/")) + '">' +
        '<div class="search-result-title">' + highlight(it.title, rawTokens) + "</div>" +
        '<div class="search-result-snippet">' + makeSnippet(h.hit, rawTokens) + "</div>" +
        '<div class="search-result-meta"><span class="search-result-badge">' + (SEARCH_LABEL[it.section] || "文档") + "</span>" + (it.cat ? escHtml(it.cat) : "") + "</div>" +
        "</div>";
    }).join("");
    if (!IS_SEARCH_PAGE && total > hits.length) {
      html += '<a class="search-view-all" href="' + (isZhPage() ? "/search/?q=" : "/search/en/?q=") + encodeURIComponent(String(raw || "").trim()) + '">' +
        (isZhPage() ? "查看全部 " + total + " 条结果 →" : "View all " + total + " results →") + "</a>";
    }
    searchResults.innerHTML = html;
    searchResults.style.display = "block";
    searchResults.scrollTop = 0;
  }
  function renderChips() {
    getQuick().then(function (d) {
      var el = searchResults.querySelector(".search-empty");
      if (!el) return;
      var lang = isZhPage() ? "zh" : "en";
      var hot = (d.hot && d.hot[lang] || []).slice(0, 8);
      if (!hot.length) return;
      var box = document.createElement("div");
      box.className = "search-panel-section";
      box.innerHTML = '<div class="search-panel-title">' + (lang === "zh" ? "热门搜索" : "Popular searches") + '</div><div class="search-chips">' +
        hot.map(function (w) { return '<button type="button" class="search-chip" data-q="' + escHtml(w) + '">' + escHtml(w) + "</button>"; }).join("") + "</div>";
      el.appendChild(box);
      box.querySelectorAll(".search-chip").forEach(function (b) {
        b.addEventListener("click", function () { applyQuery(b.getAttribute("data-q")); });
      });
    });
  }
  function renderQuickPanel() {
    var seq = ++searchSeq;
    var lang = isZhPage() ? "zh" : "en";
    var parts = [], hist = getHistory();
    if (hist.length) {
      parts.push('<div class="search-panel-section"><div class="search-panel-title">' + (lang === "zh" ? "最近搜索" : "Recent searches") +
        '</div><div class="search-chips">' + hist.map(function (w) { return '<button type="button" class="search-chip" data-q="' + escHtml(w) + '">' + escHtml(w) + "</button>"; }).join("") + "</div></div>");
    }
    getQuick().then(function (d) {
      if (seq !== searchSeq) return;
      var hot = (d.hot && d.hot[lang] || []).slice(0, 8);
      var recent = (d.recent || []).filter(function (r) { return r.lang === lang; }).slice(0, 5);
      var html = "";
      if (hot.length) {
        html += '<div class="search-panel-section"><div class="search-panel-title">' + (lang === "zh" ? "热门搜索" : "Popular searches") + '</div><div class="search-chips">' +
          hot.map(function (w) { return '<button type="button" class="search-chip" data-q="' + escHtml(w) + '">' + escHtml(w) + "</button>"; }).join("") + "</div></div>";
      }
      if (recent.length) {
        html += '<div class="search-panel-section"><div class="search-panel-title">' + (lang === "zh" ? "最近更新" : "Recently updated") + "</div>" +
          recent.map(function (r) { return '<a class="search-recent-item" href="' + escHtml(r.href) + '">' + escHtml(r.title) + "</a>"; }).join("") + "</div>";
      }
      searchResults.innerHTML = parts.join("") + html;
      searchResults.style.display = searchResults.innerHTML ? "block" : "none";
      searchResults.querySelectorAll(".search-chip").forEach(function (b) {
        b.addEventListener("click", function () { applyQuery(b.getAttribute("data-q")); });
      });
    });
  }
  function getHistory() {
    try {
      var raw = localStorage.getItem(SEARCH_HISTORY_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.slice(0, 6) : [];
    } catch (e) { return []; }
  }
  function pushHistory(q) {
    q = String(q || "").trim();
    if (q.length < 2) return;
    try {
      var arr = getHistory().filter(function (x) { return x.toLowerCase() !== q.toLowerCase(); });
      arr.unshift(q);
      localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(arr.slice(0, 6)));
    } catch (e) { /* 隐私模式下写入失败不影响搜索 */ }
  }
  function applyQuery(q) {
    if (!searchInput) return;
    searchInput.value = q;
    searchClear.style.display = q ? "block" : "none";
    searchInput.focus();
    doSearch(q);
  }
  function doSearch(raw) {
    var seq = ++searchSeq;
    var q = normText(raw);
    if (IS_SEARCH_PAGE) {
      try {
        var clean = String(raw || "").trim();
        history.replaceState(null, "", location.pathname + (clean ? "?q=" + encodeURIComponent(clean) : ""));
      } catch (e) { /* 隐私模式或 file:// 下忽略 */ }
    }
    if (!q) { renderQuickPanel(); return; }
    var rawTokens = String(raw).toLowerCase().split(/[\s,.;:!?()\[\]{}<>"'`~@#$%^&*+=|\\\/_-]+/).filter(function (x) { return x.length > 0; });
    var baseTokens = q.split(" ").filter(Boolean);
    var groups = baseTokens.map(expandToken);
    getSearchIndex().then(function (data) {
      if (seq !== searchSeq) return;
      var pageLang = isZhPage() ? "zh" : "en";
      var all = [], any = [];
      for (var i = 0; i < data.length; i++) {
        var sc = scoreHit(data[i], groups, q);
        if (sc === null) continue;
        // 同语言轻微加权，避免中英同类页面互相压过；精确匹配仍由基础分决定
        sc = Math.round(sc * (itemLangOf(data[i].raw.section) === pageLang ? 1.12 : 0.96));
        var item = { hit: data[i], sc: sc };
        any.push(item);
        if (groups.every(function (gs) { return gs.some(function (t) { return data[i].t.indexOf(t) !== -1 || data[i].c.indexOf(t) !== -1 || data[i].x.indexOf(t) !== -1; }); })) all.push(item);
      }
      var pool = all.length ? all : any;
      pool.sort(function (a, b) {
        if (b.sc !== a.sc) return b.sc - a.sc;
        var la = a.hit.raw.title.length, lb = b.hit.raw.title.length;
        if (la !== lb) return la - lb;
        return String(a.hit.raw.id).localeCompare(String(b.hit.raw.id));
      });
      renderHits(pool.slice(0, IS_SEARCH_PAGE ? 100 : 20), raw, rawTokens, pool.length);
    }).catch(function () {
      if (seq !== searchSeq) return;
      searchResults.innerHTML = '<div class="search-empty">' + (isZhPage() ? "搜索索引加载失败，请检查网络后重试" : "Failed to load the search index. Check your connection and retry.") + "</div>";
      searchResults.style.display = "block";
    });
  }
  function setActive(idx) {
    var items = searchResults.querySelectorAll(".search-result-item");
    if (!items.length) return;
    if (idx < 0) idx = items.length - 1;
    if (idx >= items.length) idx = 0;
    activeIdx = idx;
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle("active", i === idx);
      items[i].setAttribute("aria-selected", i === idx ? "true" : "false");
    }
    items[idx].scrollIntoView({ block: "nearest" });
  }

  if (searchInput) {
    searchInput.addEventListener("focus", function () {
      if (!searchInput.value.trim()) renderQuickPanel();
      if (!searchIndex) getSearchIndex().catch(function () {});
    });
    searchInput.addEventListener("input", function () {
      var v = searchInput.value;
      searchClear.style.display = v ? "block" : "none";
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { doSearch(v); }, 120);
    });
    searchInput.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!lastHits.length) return;
        e.preventDefault();
        setActive(e.key === "ArrowDown" ? activeIdx + 1 : activeIdx - 1);
      } else if (e.key === "Enter") {
        if (lastHits.length) {
          e.preventDefault();
          var idx = activeIdx >= 0 ? activeIdx : 0;
          pushHistory(searchInput.value);
          window.location.href = lastHits[idx].href;
        }
      } else if (e.key === "Escape") {
        if (searchInput.value) {
          searchInput.value = "";
          searchClear.style.display = "none";
          renderQuickPanel();
        } else {
          searchResults.style.display = "none";
        }
      }
    });
    searchClear.addEventListener("click", function () {
      searchInput.value = "";
      searchClear.style.display = "none";
      searchInput.focus();
      renderQuickPanel();
    });
    searchResults.addEventListener("click", function (e) {
      var el = e.target.closest ? e.target.closest(".search-result-item") : null;
      if (!el) return;
      pushHistory(searchInput.value);
      window.location.href = el.getAttribute("data-href");
    });
    document.addEventListener("click", function (e) {
      if (IS_SEARCH_PAGE) return;
      if (!e.target.closest(".search-box") && !e.target.closest(".search-results")) searchResults.style.display = "none";
    });
    if (IS_SEARCH_PAGE) {
      var initQ = "";
      try { initQ = new URLSearchParams(location.search).get("q") || ""; } catch (e) {}
      if (initQ) {
        searchInput.value = initQ;
        searchClear.style.display = "block";
        doSearch(initQ);
      } else {
        renderQuickPanel();
      }
    }
    // 空闲时预取索引，首次搜索零等待（不抢首屏）
    setTimeout(function () { if (!searchIndex) getSearchIndex().catch(function () {}); }, 4500);
  }

  // ---------- 平滑锚点 (页面内 #h-x) ----------
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener("click", function (e) {
      var id = a.getAttribute("href").slice(1);
      var el = document.getElementById(id);
      if (el) { e.preventDefault(); el.scrollIntoView({ behavior: "smooth" }); }
    });
  });

  // ---------- 代码块一键复制 ----------
  var isZh = (document.documentElement.getAttribute("lang") || "").toLowerCase().indexOf("zh") === 0;
  function copyFeedback(btn, ok) {
    var original = btn.getAttribute("data-label") || (isZh ? "复制" : "Copy");
    btn.textContent = ok ? (isZh ? "已复制 ✓" : "Copied ✓") : (isZh ? "复制失败" : "Copy failed");
    btn.classList.add(ok ? "copied" : "copy-fail");
    setTimeout(function () {
      btn.textContent = original;
      btn.classList.remove("copied", "copy-fail");
    }, 1600);
  }
  function fallbackCopy(text, cb) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus(); ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      cb(ok);
    } catch (e) { cb(false); }
  }
  document.querySelectorAll(".code-copy-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var block = btn.closest(".code-block");
      var pre = block ? block.querySelector("pre") : null;
      if (!pre) return;
      var text = pre.innerText;
      var done = function (ok) { copyFeedback(btn, ok); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallbackCopy(text, done); });
      } else {
        fallbackCopy(text, done);
      }
    });
  });

  // 视频逐字稿：点击 [mm:ss] 时间戳跳转到视频对应进度
  document.addEventListener("click", function (e) {
    var ts = e.target.closest && e.target.closest(".transcript-list .ts");
    if (!ts) return;
    var t = parseFloat(ts.getAttribute("data-t"));
    if (isNaN(t)) return;
    var v = document.querySelector("article .article-content video") || document.querySelector("video");
    if (!v) return;
    try {
      v.currentTime = t;
      v.scrollIntoView({ behavior: "smooth", block: "center" });
      if (v.paused && v.play) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    } catch (_) {}
  });
})();
