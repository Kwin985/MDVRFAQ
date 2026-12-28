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
  var SEARCH_PATH = { zh_docs: "/zh/docs/", en_docs: "/en/docs/", zh_videos: "/zh/videos/", en_videos: "/en/videos/" };
  var SEARCH_LABEL = {
    zh_docs: "文档", en_docs: "Docs", zh_videos: "视频", en_videos: "Videos",
    guides: "指南", guides_en: "Guide", templates: "模板", templates_en: "Template",
    downloads: "下载", downloads_en: "Download",
    tools: "工具", tools_en: "Tool", products: "产品", products_en: "Product",
    topics: "主题", topics_en: "Topic"
  };
  var SEARCH_GROUP = {
    zh_docs: "docs", en_docs: "docs", zh_videos: "videos", en_videos: "videos",
    guides: "guides", guides_en: "guides", templates: "templates", templates_en: "templates",
    downloads: "downloads", downloads_en: "downloads",
    tools: "tools", tools_en: "tools", products: "products", products_en: "products",
    topics: "topics", topics_en: "topics"
  };
  var SEARCH_GROUP_LABEL = {
    docs: ["文档", "Docs"], videos: ["视频", "Videos"], guides: ["指南", "Guides"],
    templates: ["模板", "Templates"], downloads: ["下载", "Downloads"],
    tools: ["工具", "Tools"], products: ["产品", "Products"], topics: ["主题", "Topics"]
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
    ["ota", "upgrade", "firmware", "升级"],
    ["wifi", "wi-fi", "无线", "wlan"],
    ["回放", "录像回放", "playback", "video playback"]
  ];
  var SEARCH_HISTORY_KEY = "mdvr-search-history";
  var IS_SEARCH_PAGE = !!document.getElementById("searchPageFlag");
  var IS_HOME = !!document.getElementById("homePageFlag");
  var HOME_LANG = (function () {
    try { var s = localStorage.getItem("mdvr-home-lang"); if (s === "zh" || s === "en") return s; } catch (e) {}
    return (navigator.language || "zh").toLowerCase().indexOf("zh") === 0 ? "zh" : "en";
  })();
  var HOME_HOT_FALLBACK = {
    zh: ["扫码配置", "不录像", "ADAS", "DSM", "BSD", "平台注册", "GPS", "升级固件"],
    en: ["QR code", "not recording", "ADAS", "DSM", "BSD", "registration", "GPS", "firmware upgrade"]
  };
  var AI_QUICK = null, AI_QUICK_LOADING = null, AI_HIGHLIGHT = false;
  var searchIndex = [], searchLoaded = {}, searchAll = false, searchLoading = null, searchMore = null;
  var searchQuick = null;
  var searchSeq = 0, searchTimer = 0, activeIdx = -1, lastHits = [];
  var lastQueryRaw = "", lastCtx = null, lastPool = [], activeFilter = "all", lastRenderedSig = "";

  function escHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function searchSource() { return IS_HOME ? "home" : (IS_SEARCH_PAGE ? "search_page" : "sidebar"); }
  function trackEvent(name, params) {
    if (typeof window.gtag !== "function") return;
    try { window.gtag("event", name, params || {}); } catch (e) {}
  }
  function trackTerm() { return String(lastCtx && lastCtx.raw || searchInput && searchInput.value || "").trim().slice(0, 80); }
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
  function pageLang() { return IS_HOME ? HOME_LANG : (isZhPage() ? "zh" : "en"); }
  function searchBaseUrl(lang) { return lang === "en" ? "/search/en/?q=" : "/search/?q="; }
  function itemLangOf(section) {
    if (section === "en_docs" || section === "en_videos" || section === "products_en" || section === "guides_en" ||
        section === "templates_en" || section === "downloads_en" || section === "tools_en" || section === "topics_en") return "en";
    return "zh";
  }
  function itemHref(it) { return it.path || ((SEARCH_PATH[it.section] || "/zh/docs/") + it.id + "/"); }

  // 索引分片：先加载当前语言 + extra（首屏快），另一语言在后台补齐后静默刷新当前结果
  function fetchSections(list) {
    return Promise.all(list.map(function (s) {
      return fetch("/search/" + s + ".json").then(function (r) {
        return r.ok ? r.json() : [];
      }).catch(function () { return []; });
    })).then(function (arrs) {
      var flat = [];
      arrs.forEach(function (arr) { if (arr && arr.length) flat = flat.concat(arr); });
      return flat;
    });
  }
  function appendIndex(flat) {
    for (var i = 0; i < flat.length; i++) {
      var it = flat[i];
      searchIndex.push({
        raw: it, t: normText(it.title), c: normText(it.cat), x: normText(it.text),
        g: SEARCH_GROUP[it.section] || "docs"
      });
    }
  }
  function primarySections() {
    if (IS_HOME) return SEARCH_SECTIONS.slice();
    return isZhPage() ? ["zh_docs", "zh_videos", "extra"] : ["en_docs", "en_videos", "extra"];
  }
  function secondarySections() {
    if (IS_HOME) return [];
    return isZhPage() ? ["en_docs", "en_videos"] : ["zh_docs", "zh_videos"];
  }
  function getSearchIndex() {
    if (searchLoaded.primary) return Promise.resolve(searchIndex);
    if (searchLoading) return searchLoading;
    searchLoading = fetchSections(primarySections()).then(function (flat) {
      appendIndex(flat);
      searchLoaded.primary = true;
      // 首页一次性载入双语索引，实现全站双语混合加权；其他页在后台补齐另一语言
      if (IS_HOME) searchAll = true;
      else setTimeout(function () { loadSecondaryIndex(); }, 900);
      return searchIndex;
    }).catch(function (e) { searchLoading = null; throw e; });
    return searchLoading;
  }
  function getAiQuick() {
    if (AI_QUICK) return Promise.resolve(AI_QUICK);
    if (AI_QUICK_LOADING) return AI_QUICK_LOADING;
    AI_QUICK_LOADING = fetch("/ai/quick-answers.json").then(function (r) {
      return r.ok ? r.json() : { items: [] };
    }).catch(function () { return { items: [] }; }).then(function (d) {
      AI_QUICK = d; return d;
    });
    return AI_QUICK_LOADING;
  }
  function matchQuickAnswer(raw) {
    if (!AI_QUICK || !AI_QUICK.items) return null;
    var q = normText(raw);
    if (q.length < 2) return null;
    var best = null, bestScore = 0;
    AI_QUICK.items.forEach(function (it) {
      var score = 0;
      (it.keys || []).forEach(function (k) {
        var nk = normText(k);
        if (!nk) return;
        if (q === nk) score = Math.max(score, 100);
        else if (q.indexOf(nk) !== -1 || nk.indexOf(q) !== -1) score = Math.max(score, 70 + Math.min(nk.length, 10));
      });
      var tzh = normText(it.title_zh), ten = normText(it.title_en);
      if (tzh && (q.indexOf(tzh) !== -1 || tzh.indexOf(q) !== -1)) score = Math.max(score, 60);
      if (ten && (q.indexOf(ten) !== -1 || ten.indexOf(q) !== -1)) score = Math.max(score, 60);
      if (score > bestScore) { bestScore = score; best = it; }
    });
    return bestScore >= 60 ? best : null;
  }
  function renderQuickAnswerCard(raw) {
    var it = matchQuickAnswer(raw);
    if (!it) return "";
    var zh = pageLang() === "zh";
    var title = zh ? it.title_zh : it.title_en;
    var steps = (zh ? it.steps_zh : it.steps_en) || [];
    var links = it.links || [];
    var out = '<div class="search-quick-answer' + (AI_HIGHLIGHT ? " ai-focus" : "") + '">' +
      '<div class="search-qa-label">' + (zh ? "AI 快速答案 · 来自本站指南" : "AI quick answer · from site guides") + "</div>" +
      '<div class="search-qa-title">' + escHtml(title) + "</div>";
    if (steps.length) {
      out += '<ol class="search-qa-steps">' + steps.map(function (s) { return "<li>" + escHtml(s) + "</li>"; }).join("") + "</ol>";
    }
    if (it.guide) {
      out += '<div class="search-qa-links"><a href="' + escHtml(zh ? it.guide.zhHref : it.guide.enHref) + '">' +
        (zh ? "阅读完整指南 →" : "Read the full guide →") + "</a>";
      links.slice(0, 2).forEach(function (l) {
        out += '<a href="' + escHtml(zh ? l.zhHref : l.enHref) + '">' + escHtml(zh ? l.zhTitle : l.enTitle) + " →</a>";
      });
      out += "</div>";
    } else if (links.length) {
      out += '<div class="search-qa-links">' + links.map(function (l) {
        return '<a href="' + escHtml(zh ? l.zhHref : l.enHref) + '">' + escHtml(zh ? l.zhTitle : l.enTitle) + " →</a>";
      }).join("") + "</div>";
    }
    out += "</div>";
    AI_HIGHLIGHT = false;
    return out;
  }
  function loadSecondaryIndex() {
    if (searchAll) return Promise.resolve(searchIndex);
    if (searchMore) return searchMore;
    searchMore = fetchSections(secondarySections()).then(function (flat) {
      appendIndex(flat);
      searchAll = true;
      searchMore = null;
      refreshSearchSilently();
      return searchIndex;
    }).catch(function () { searchMore = null; return searchIndex; });
    return searchMore;
  }
  function refreshSearchSilently() {
    if (!lastQueryRaw || !normText(lastQueryRaw)) return;
    if (!searchResults || searchResults.style.display === "none") return;
    doSearch(lastQueryRaw, true);
  }
  function getQuick() {
    if (searchQuick) return Promise.resolve(searchQuick);
    return fetch("/search/quick.json").then(function (r) { return r.json(); }).then(function (d) {
      searchQuick = d; return d;
    }).catch(function () { return { hot: {}, recent: [] }; });
  }

  function highlight(text, tokens) {
    var raw = String(text || ""), lower = raw.toLowerCase(), ranges = [];
    tokens.forEach(function (tok) {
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
  function makeSnippet(hit, tokens) {
    var raw = String(hit.raw.text || ""), lower = raw.toLowerCase(), pos = -1;
    for (var i = 0; i < tokens.length; i++) {
      var t = String(tokens[i]).toLowerCase();
      if (!t) continue;
      var p = lower.indexOf(t);
      if (p !== -1 && (pos === -1 || p < pos)) pos = p;
    }
    if (pos === -1) return highlight(raw.slice(0, 84), tokens);
    var start = Math.max(0, pos - 28), end = Math.min(raw.length, pos + 72);
    return (start > 0 ? "…" : "") + highlight(raw.slice(start, end), tokens) + (end < raw.length ? "…" : "");
  }
  function buildContext(raw) {
    var q = normText(raw);
    var rawLower = String(raw == null ? "" : raw).toLowerCase();
    var rawTokens = rawLower.split(/[\s,.;:!?()\[\]{}<>"'`~@#$%^&*+=|\\\/_-]+/).filter(function (x) { return x.length > 0; });
    var baseTokens = q.split(" ").filter(Boolean);
    var groups = baseTokens.map(expandToken);
    var hl = [];
    function addHl(t) {
      t = String(t || "").toLowerCase();
      if (!t || t.length < 2) return;
      // 2 个字符的纯英文/数字太短（如 sd、4g 里的字母片段），容易误高亮整页
      if (t.length === 2 && !/[\u4e00-\u9fff]/.test(t)) return;
      if (hl.indexOf(t) === -1) hl.push(t);
    }
    rawTokens.forEach(addHl);
    groups.forEach(function (gs) { gs.forEach(addHl); });
    hl.sort(function (a, b) { return b.length - a.length; });
    return { raw: String(raw == null ? "" : raw), q: q, rawTokens: rawTokens, baseTokens: baseTokens, groups: groups, hl: hl };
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
  function runSearch(data, ctx) {
    var all = [], any = [], lang = pageLang();
    for (var i = 0; i < data.length; i++) {
      var hit = data[i];
      var sc = scoreHit(hit, ctx.groups, ctx.q);
      if (sc === null) continue;
      // 同语言轻微加权，避免中英同类页面互相压过；精确匹配仍由基础分决定
      sc = Math.round(sc * (itemLangOf(hit.raw.section) === lang ? 1.12 : 0.96));
      var item = { hit: hit, sc: sc };
      any.push(item);
      if (ctx.groups.every(function (gs) { return gs.some(function (t) { return hit.t.indexOf(t) !== -1 || hit.c.indexOf(t) !== -1 || hit.x.indexOf(t) !== -1; }); })) all.push(item);
    }
    var pool = all.length ? all : any;
    pool.sort(function (a, b) {
      if (b.sc !== a.sc) return b.sc - a.sc;
      var la = a.hit.raw.title.length, lb = b.hit.raw.title.length;
      if (la !== lb) return la - lb;
      return String(a.hit.raw.id).localeCompare(String(b.hit.raw.id));
    });
    return pool;
  }
  function groupOfHit(h) { return SEARCH_GROUP[h.raw.section] || "docs"; }
  function groupCounts(pool) {
    var c = {};
    for (var i = 0; i < pool.length; i++) {
      var g = groupOfHit(pool[i].hit);
      c[g] = (c[g] || 0) + 1;
    }
    return c;
  }
  function renderPool() {
    if (!lastCtx) return;
    var zh = pageLang() === "zh";
    var pool = lastPool || [];
    var counts = groupCounts(pool);
    var groups = Object.keys(counts).filter(function (g) { return counts[g] > 0; });
    groups.sort(function (a, b) { return counts[b] - counts[a] || a.localeCompare(b); });
    if (activeFilter !== "all" && !counts[activeFilter]) activeFilter = "all";
    var filtered = activeFilter === "all" ? pool : pool.filter(function (x) { return groupOfHit(x.hit) === activeFilter; });
    var limit = IS_SEARCH_PAGE ? 100 : (IS_HOME ? 8 : 20);
    var shown = filtered.slice(0, limit);
    activeIdx = -1;
    if (searchInput) {
      searchInput.setAttribute("aria-expanded", "true");
      searchInput.removeAttribute("aria-activedescendant");
    }
    lastRenderedSig = pool.length + "|" + activeFilter + "|" + shown.map(function (x) { return itemHref(x.hit.raw); }).join(",");
    lastHits = shown.map(function (h) { return { href: itemHref(h.hit.raw) }; });
    if (!pool.length) { renderNoResults(); return; }
    var total = pool.length, shownTotal = filtered.length;
    var countText = zh
      ? "找到 " + total + " 条结果" + (shownTotal < total ? "，当前显示 " + shownTotal + " 条" : "") + (shownTotal > shown.length ? "，列出前 " + shown.length + " 条" : "")
      : total + (total === 1 ? " result" : " results") + (shownTotal < total ? ", showing " + shownTotal : "") + (shownTotal > shown.length ? ", top " + shown.length + " listed" : "");
    var html = renderQuickAnswerCard(lastCtx.raw) + '<div class="search-result-count" aria-live="polite">' + countText + "</div>";
    if (groups.length > 1 && total >= 4) {
      html += '<div class="search-filters" role="group" aria-label="' + (zh ? "按类型筛选" : "Filter by type") + '">' +
        '<button type="button" class="search-filter' + (activeFilter === "all" ? " active" : "") + '" data-group="all">' + (zh ? "全部" : "All") + ' <span>' + total + "</span></button>" +
        groups.map(function (g) {
          var pair = SEARCH_GROUP_LABEL[g] || [g, g];
          return '<button type="button" class="search-filter' + (activeFilter === g ? " active" : "") + '" data-group="' + g + '">' + (zh ? pair[0] : pair[1]) + ' <span>' + counts[g] + "</span></button>";
        }).join("") + "</div>";
    }
    html += shown.map(function (h, i) {
      var it = h.hit.raw;
      return '<div class="search-result-item" id="sr-opt-' + i + '" role="option" aria-selected="false" data-idx="' + i + '" data-href="' + itemHref(it) + '">' +
        '<div class="search-result-title">' + highlight(it.title, lastCtx.hl) + "</div>" +
        '<div class="search-result-snippet">' + makeSnippet(h.hit, lastCtx.hl) + "</div>" +
        '<div class="search-result-meta"><span class="search-result-badge">' + (SEARCH_LABEL[it.section] || (zh ? "文档" : "Docs")) + "</span>" + (it.cat ? escHtml(it.cat) : "") + "</div>" +
        "</div>";
    }).join("");
    if (!IS_SEARCH_PAGE && total > shown.length) {
      var viewZh = IS_HOME ? HOME_LANG === "zh" : zh;
      html += '<a class="search-view-all" href="' + searchBaseUrl(viewZh ? "zh" : "en") + encodeURIComponent(lastCtx.raw.trim()) + '">' +
        (viewZh ? "查看全部 " + total + " 条结果 →" : "View all " + total + " results →") + "</a>";
    }
    searchResults.innerHTML = html;
    searchResults.style.display = "block";
    searchResults.scrollTop = 0;
  }
  function editDist1(a, b) {
    if (a === b) return false;
    var la = a.length, lb = b.length;
    if (Math.abs(la - lb) > 1) return false;
    var i = 0, j = 0, diff = 0;
    while (i < la && j < lb) {
      if (a.charAt(i) === b.charAt(j)) { i++; j++; continue; }
      diff++;
      if (diff > 1) return false;
      if (la > lb) i++;
      else if (lb > la) j++;
      else { i++; j++; }
    }
    if (i < la || j < lb) diff++;
    return diff <= 1;
  }
  function suggestClose(ctx, data) {
    var out = [], seen = {};
    if (!ctx || !ctx.q) return out;
    function add(it) {
      var href = itemHref(it);
      if (seen[href]) return;
      seen[href] = 1;
      out.push(it);
    }
    var chars = ctx.q.replace(/\s+/g, "").split("");
    if (chars.length >= 2 && /[\u4e00-\u9fff]/.test(ctx.q)) {
      var scored = [];
      for (var i = 0; i < data.length; i++) {
        var hit = data[i], hay = hit.t + " " + hit.c, k, hitN = 0;
        for (k = 0; k < chars.length; k++) if (hay.indexOf(chars[k]) !== -1) hitN++;
        var ratio = hitN / chars.length;
        if (ratio >= 0.6 && hit.raw.title.length <= Math.max(14, chars.length * 3)) {
          scored.push({ hit: hit, sc: ratio * 100 - hit.raw.title.length });
        }
      }
      scored.sort(function (a, b) { return b.sc - a.sc; });
      for (var s = 0; s < scored.length && out.length < 3; s++) add(scored[s].hit.raw);
    }
    if (out.length < 3 && /^[a-z0-9 ]+$/.test(ctx.q)) {
      for (var t = 0; t < ctx.baseTokens.length && out.length < 3; t++) {
        var tok = ctx.baseTokens[t];
        if (tok.length < 4) continue;
        for (var j = 0; j < data.length && out.length < 3; j++) {
          if (data[j].t.indexOf(tok) !== -1) continue;
          var words = data[j].t.split(/\s+/);
          for (var w = 0; w < words.length; w++) {
            if (words[w].length >= 3 && editDist1(words[w], tok)) { add(data[j].raw); break; }
          }
        }
      }
    }
    return out.slice(0, 3);
  }
  function renderNoResults() {
    var zh = pageLang() === "zh";
    var raw = lastCtx ? lastCtx.raw : "";
    var html = renderQuickAnswerCard(raw) + '<div class="search-empty">' +
      (zh ? "没有找到和「" + escHtml(raw) + "」相关的结果" : "No results for “" + escHtml(raw) + "”") +
      '<div class="search-empty-tip">' + (zh ? "试试更短的关键词，或点下方热门搜索" : "Try a shorter keyword, or tap a popular search below") + "</div></div>";
    var sug = suggestClose(lastCtx, searchIndex);
    if (sug.length) {
      html += '<div class="search-suggest"><div class="search-panel-title">' + (zh ? "你是不是想找" : "Did you mean") + "</div>" +
        sug.map(function (it) {
          return '<a class="search-suggest-item" href="' + itemHref(it) + '"><span class="search-suggest-title">' + escHtml(it.title) +
            '</span><span class="search-result-badge">' + (SEARCH_LABEL[it.section] || (zh ? "文档" : "Docs")) + "</span></a>";
        }).join("") + "</div>";
    }
    searchResults.innerHTML = html;
    searchResults.style.display = "block";
    activeIdx = -1;
    lastHits = [];
    if (searchInput) {
      searchInput.setAttribute("aria-expanded", "true");
      searchInput.removeAttribute("aria-activedescendant");
    }
    renderChips();
  }
  function renderChips() {
    var seq = searchSeq;
    getQuick().then(function (d) {
      if (seq !== searchSeq) return;
      var el = searchResults.querySelector(".search-empty");
      if (!el) return;
      var lang = pageLang();
      var hot = (d.hot && d.hot[lang] || []).slice(0, 8);
      if (!hot.length) return;
      var box = document.createElement("div");
      box.className = "search-panel-section";
      box.innerHTML = '<div class="search-panel-title">' + (lang === "zh" ? "热门搜索" : "Popular searches") + '</div><div class="search-chips">' +
        hot.map(function (w) { return '<button type="button" class="search-chip" data-q="' + escHtml(w) + '">' + escHtml(w) + "</button>"; }).join("") + "</div>";
      var sug = searchResults.querySelector(".search-suggest");
      if (sug) searchResults.insertBefore(box, sug.nextSibling);
      else el.appendChild(box);
      box.querySelectorAll(".search-chip").forEach(function (b) {
        b.addEventListener("click", function () {
          var w = b.getAttribute("data-q");
          if (IS_HOME) {
            pushHistory(w);
            trackEvent("site_search_hot", { search_term: w, source: "home" });
            window.location.href = searchBaseUrl(HOME_LANG) + encodeURIComponent(w);
          } else applyQuery(w);
        });
      });
    });
  }
  function bindQuickPanel() {
    searchResults.querySelectorAll(".search-chip").forEach(function (b) {
      b.addEventListener("click", function () { applyQuery(b.getAttribute("data-q")); });
    });
    searchResults.querySelectorAll('[data-act="clear-history"]').forEach(function (b) {
      b.addEventListener("click", function () {
        try { localStorage.removeItem(SEARCH_HISTORY_KEY); } catch (e) {}
        renderQuickPanel();
        if (searchInput) searchInput.focus();
      });
    });
  }
  function renderQuickPanel() {
    var seq = ++searchSeq;
    var lang = pageLang(), zh = lang === "zh";
    var parts = [], hist = getHistory();
    if (hist.length) {
      parts.push('<div class="search-panel-section"><div class="search-panel-head"><div class="search-panel-title">' + (zh ? "最近搜索" : "Recent searches") +
        '</div><button type="button" class="search-hist-clear" data-act="clear-history">' + (zh ? "清除" : "Clear") + "</button></div>" +
        '<div class="search-chips">' + hist.map(function (w) { return '<button type="button" class="search-chip" data-q="' + escHtml(w) + '">' + escHtml(w) + "</button>"; }).join("") + "</div></div>");
    }
    getQuick().then(function (d) {
      if (seq !== searchSeq) return;
      var hot = (d.hot && d.hot[lang] || []).slice(0, 8);
      var recent = (d.recent || []).filter(function (r) { return r.lang === lang; }).slice(0, 5);
      var html = "";
      if (hot.length) {
        html += '<div class="search-panel-section"><div class="search-panel-title">' + (zh ? "热门搜索" : "Popular searches") + '</div><div class="search-chips">' +
          hot.map(function (w) { return '<button type="button" class="search-chip" data-q="' + escHtml(w) + '">' + escHtml(w) + "</button>"; }).join("") + "</div></div>";
      }
      if (recent.length) {
        html += '<div class="search-panel-section"><div class="search-panel-title">' + (zh ? "最近更新" : "Recently updated") + "</div>" +
          recent.map(function (r) { return '<a class="search-recent-item" href="' + escHtml(r.href) + '">' + escHtml(r.title) + "</a>"; }).join("") + "</div>";
      }
      searchResults.innerHTML = parts.join("") + html;
      searchResults.style.display = searchResults.innerHTML ? "block" : "none";
      if (searchInput) {
        searchInput.setAttribute("aria-expanded", searchResults.style.display === "block" ? "true" : "false");
        searchInput.removeAttribute("aria-activedescendant");
      }
      lastHits = [];
      activeIdx = -1;
      bindQuickPanel();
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
  function syncSearchUrl(raw) {
    if (!IS_SEARCH_PAGE) return;
    var clean = String(raw || "").trim();
    // 先读取 ai=1 再改写 URL，避免 replaceState 抹掉标记导致语言切换丢失高亮
    var aiFlag = "";
    try { if (new URLSearchParams(location.search).get("ai") === "1") aiFlag = "&ai=1"; } catch (e) {}
    try {
      history.replaceState(null, "", location.pathname + (clean ? "?q=" + encodeURIComponent(clean) : "") + aiFlag);
    } catch (e) { /* 隐私模式或 file:// 下忽略 */ }
    var lb = document.querySelector(".lang-btn");
    if (lb) {
      var base = location.pathname.indexOf("/en/") !== -1 ? "/search/" : "/search/en/";
      lb.setAttribute("href", base + (clean ? "?q=" + encodeURIComponent(clean) : "") + aiFlag);
    }
  }
  function settleSearch(seq, ctx, pool, soft) {
    if (seq !== searchSeq) return;
    lastCtx = ctx;
    lastPool = pool;
    if (!soft) {
      activeFilter = "all";
      trackEvent("site_search", {
        search_term: String(ctx.raw || "").trim().slice(0, 80),
        source: searchSource(),
        result_count: pool.length,
        quick_answer: !!matchQuickAnswer(ctx.raw)
      });
      renderPool();
      return;
    }
    // 后台补齐另一语言索引后：仅当结果数量或列表发生变化时才重绘，避免打断键盘选择
    var filtered = activeFilter === "all" ? pool : pool.filter(function (x) { return groupOfHit(x.hit) === activeFilter; });
    var limit = IS_SEARCH_PAGE ? 100 : 20;
    var sig = pool.length + "|" + activeFilter + "|" + filtered.slice(0, limit).map(function (x) { return itemHref(x.hit.raw); }).join(",");
    if (sig === lastRenderedSig) return;
    renderPool();
  }
  function doSearch(raw, soft) {
    var seq = ++searchSeq;
    lastQueryRaw = String(raw == null ? "" : raw);
    var ctx = buildContext(raw);
    if (IS_SEARCH_PAGE) syncSearchUrl(raw);
    if (!ctx.q) {
      lastCtx = null; lastPool = []; activeFilter = "all"; lastRenderedSig = "";
      renderQuickPanel();
      return;
    }
    Promise.all([getSearchIndex(), getAiQuick()]).then(function (res) {
      if (seq !== searchSeq) return;
      var data = res[0];
      var pool = runSearch(data, ctx);
      if (!pool.length && !searchAll && !soft) {
        // 当前语言没命中：等另一语言索引补齐后再判定是否真无结果，避免短暂误报「没有结果」
        searchResults.innerHTML = '<div class="search-empty">' + (isZhPage() ? "正在搜索全部内容…" : "Searching all content…") + "</div>";
        searchResults.style.display = "block";
        loadSecondaryIndex().then(function () {
          if (seq !== searchSeq) return;
          settleSearch(seq, ctx, runSearch(data, ctx), false);
        });
        return;
      }
      settleSearch(seq, ctx, pool, !!soft);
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
    if (searchInput) searchInput.setAttribute("aria-activedescendant", items[idx].id || "");
  }

  if (searchInput) {
    searchInput.setAttribute("role", "combobox");
    searchInput.setAttribute("aria-autocomplete", "list");
    searchInput.setAttribute("aria-expanded", "false");
    searchInput.setAttribute("aria-controls", "searchResults");
    if (searchResults) searchResults.setAttribute("role", "listbox");
    var composing = false;
    searchInput.addEventListener("compositionstart", function () { composing = true; });
    searchInput.addEventListener("compositionend", function () {
      composing = false;
      searchClear.style.display = searchInput.value ? "block" : "none";
      clearTimeout(searchTimer);
      var val = searchInput.value;
      searchTimer = setTimeout(function () { doSearch(val); }, 60);
    });
    searchInput.addEventListener("focus", function () {
      if (!searchInput.value.trim()) renderQuickPanel();
      if (!searchLoaded.primary) getSearchIndex().catch(function () {});
    });
    searchInput.addEventListener("input", function (e) {
      var v = searchInput.value;
      searchClear.style.display = v ? "block" : "none";
      // 中文输入法合成过程中不触发搜索，避免拿拼音字母当关键词
      if (composing || (e && e.isComposing)) return;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { doSearch(v); }, 120);
    });
    searchInput.addEventListener("keydown", function (e) {
      if (e.isComposing || composing) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!lastHits.length) return;
        e.preventDefault();
        setActive(e.key === "ArrowDown" ? activeIdx + 1 : activeIdx - 1);
      } else if (e.key === "Enter") {
        var q = String(searchInput.value || "").trim();
        if (IS_HOME) {
          if (!q) return;
          e.preventDefault();
          pushHistory(q);
          // 首页仿 Google/Baidu：回车默认进完整搜索页；用上下键选中某条后才直达该条
          window.location.href = (activeIdx >= 0 && lastHits[activeIdx])
            ? lastHits[activeIdx].href
            : searchBaseUrl(HOME_LANG) + encodeURIComponent(q);
        } else if (IS_SEARCH_PAGE) {
          if (!q) return;
          e.preventDefault();
          pushHistory(q);
          if (activeIdx >= 0 && lastHits[activeIdx]) {
            trackEvent("site_search_click", { position: activeIdx + 1, search_term: q.slice(0, 80), href: lastHits[activeIdx].href });
            window.location.href = lastHits[activeIdx].href;
          } else {
            // 搜索页改词后回车应刷新当前结果，而不是直接跳到第一条
            clearTimeout(searchTimer);
            doSearch(q);
            if (searchResults && searchResults.scrollIntoView) searchResults.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        } else if (lastHits.length) {
          e.preventDefault();
          var idx = activeIdx >= 0 ? activeIdx : 0;
          pushHistory(searchInput.value);
          trackEvent("site_search_click", { position: idx + 1, search_term: String(searchInput.value || "").trim().slice(0, 80), href: lastHits[idx].href });
          window.location.href = lastHits[idx].href;
        }
      } else if (e.key === "Escape") {
        if (searchInput.value) {
          searchInput.value = "";
          searchClear.style.display = "none";
          renderQuickPanel();
        } else {
          searchResults.style.display = "none";
          searchInput.setAttribute("aria-expanded", "false");
          searchInput.removeAttribute("aria-activedescendant");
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
      var flt = e.target.closest ? e.target.closest(".search-filter") : null;
      if (flt) {
        activeFilter = flt.getAttribute("data-group") || "all";
        trackEvent("site_search_filter", { filter: activeFilter, source: searchSource(), search_term: trackTerm() });
        renderPool();
        return;
      }
      var qa = e.target.closest ? e.target.closest(".search-qa-links a") : null;
      if (qa) {
        trackEvent("site_search_qa_click", { href: qa.getAttribute("href"), search_term: trackTerm(), source: searchSource() });
        return;
      }
      var el = e.target.closest ? e.target.closest(".search-result-item") : null;
      if (!el) return;
      pushHistory(searchInput.value);
      trackEvent("site_search_click", {
        position: parseInt(el.getAttribute("data-idx"), 10) + 1,
        search_term: trackTerm(), href: el.getAttribute("data-href"), source: searchSource()
      });
      window.location.href = el.getAttribute("data-href");
    });
    document.addEventListener("click", function (e) {
      if (IS_SEARCH_PAGE) return;
      if (!e.target.closest(".home-search-wrap") && !e.target.closest(".search-box") && !e.target.closest(".search-results")) {
        searchResults.style.display = "none";
        searchInput.setAttribute("aria-expanded", "false");
        searchInput.removeAttribute("aria-activedescendant");
      }
    });
    if (IS_SEARCH_PAGE) {
      var initQ = "", params = {};
      try { params = new URLSearchParams(location.search); initQ = params.get("q") || ""; } catch (e) {}
      AI_HIGHLIGHT = params.get("ai") === "1";
      if (initQ) {
        searchInput.value = initQ;
        searchClear.style.display = "block";
        doSearch(initQ);
      } else {
        renderQuickPanel();
      }
    }
    // 空闲时预取索引，首次搜索零等待（不抢首屏；移动端/省流量模式延后，避免首屏后立刻下载双语索引）
    var prefetchDelay = IS_HOME ? 1600 : 4500;
    try {
      var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (conn && conn.saveData) prefetchDelay = 8000;
      else if (IS_HOME && window.innerWidth <= 560) prefetchDelay = 4500;
      else if (IS_HOME && conn && /2g|3g/.test(conn.effectiveType || "")) prefetchDelay = 4500;
    } catch (e) {}
    setTimeout(function () { if (!searchLoaded.primary) getSearchIndex().catch(function () {}); }, prefetchDelay);
  }

  // 首页专属：表单提交、AI 问答入口、热门词 chips、?q= 直达
  if (IS_HOME) {
    try {
      var hp = new URLSearchParams(location.search);
      var hq = (hp.get("q") || "").trim();
      if (hq) {
        pushHistory(hq);
        window.location.replace(searchBaseUrl(HOME_LANG) + encodeURIComponent(hq) + (hp.get("ai") === "1" ? "&ai=1" : ""));
      }
    } catch (e) {}
    function homeHotClick(b) {
      var q = b.getAttribute("data-q") || "";
      pushHistory(q);
      trackEvent("site_search_hot", { search_term: q, source: "home" });
      window.location.href = searchBaseUrl(HOME_LANG) + encodeURIComponent(q);
    }
    document.querySelectorAll("#homeHotChips .search-chip").forEach(function (b) {
      b.addEventListener("click", function () { homeHotClick(b); });
    });
    if (HOME_LANG === "en") {
      if (searchInput) {
        searchInput.placeholder = "Search MDVR issues, setup, models…";
        searchInput.setAttribute("aria-label", "Site search");
      }
      if (searchClear) searchClear.setAttribute("aria-label", "Clear");
      var aiBtn = document.getElementById("homeAiBtn"), sbBtn = document.querySelector(".home-search-btn");
      if (aiBtn) aiBtn.textContent = "Ask AI";
      if (sbBtn) sbBtn.textContent = "Search";
    }
    function homeSubmit(ai) {
      var q = (searchInput && String(searchInput.value || "").trim()) || "";
      if (!q) { if (searchInput) searchInput.focus(); return; }
      pushHistory(q);
      window.location.href = searchBaseUrl(HOME_LANG) + encodeURIComponent(q) + (ai ? "&ai=1" : "");
    }
    var homeForm = document.getElementById("homeSearchForm");
    if (homeForm) homeForm.addEventListener("submit", function (e) { e.preventDefault(); homeSubmit(false); });
    var homeAiBtn = document.getElementById("homeAiBtn");
    if (homeAiBtn) homeAiBtn.addEventListener("click", function () { homeSubmit(true); });
    getQuick().then(function (d) {
      var box = document.getElementById("homeHotChips");
      if (!box) return;
      var hot = (d.hot && d.hot[HOME_LANG]) || HOME_HOT_FALLBACK[HOME_LANG] || [];
      box.innerHTML = '<span class="home-hot-label">' + (HOME_LANG === "zh" ? "热门搜索" : "Popular") + "</span>" +
        hot.slice(0, 8).map(function (w) {
          return '<button type="button" class="search-chip" data-q="' + escHtml(w) + '">' + escHtml(w) + "</button>";
        }).join("");
      box.querySelectorAll(".search-chip").forEach(function (b) {
        b.addEventListener("click", function () { homeHotClick(b); });
      });
    });
  }

  // 快捷键：/ 或 Ctrl+K（⌘K）聚焦搜索框；文档页移动端自动展开侧边栏
  document.addEventListener("keydown", function (e) {
    if (!searchInput) return;
    var key = String(e.key || "").toLowerCase();
    var isK = (e.ctrlKey || e.metaKey) && !e.altKey && key === "k";
    var isSlash = e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (!isK && !isSlash) return;
    if (isSlash) {
      var t = e.target || {}, tag = (t.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || t.isContentEditable) return;
    }
    e.preventDefault();
    if (isSlash && sidebar && window.innerWidth <= 768 && !sidebar.classList.contains("open") && typeof openSidebar === "function") openSidebar(true);
    searchInput.focus();
    if (isK) { try { searchInput.select(); } catch (err) {} }
  });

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
