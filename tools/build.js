/**
 * MDVR FAQ - Static Prerender Build
 * 把 content.json 中的 352 个页面预渲染为干净 URL 的静态 HTML，
 * 并产出 sitemap.xml / robots.txt / llms.txt / 404.html / _headers / 落地页。
 *
 * 用法:
 *   node tools/build.js
 *   VIDEO_BASE=https://customer-subdomain.cloudflarestream.com node tools/build.js
 *   SITE_URL=https://mdvrfaq.com node tools/build.js
 */
const fs = require('fs');
const path = require('path');
// marked 以仓库内 assets/js/vendor 为源码真相（dist 可能在构建前尚不存在）
const MARKED_SRC = path.resolve(__dirname, '../assets/js/vendor/marked.min.js');
const MARKED_FALLBACK = path.resolve(__dirname, '../dist/assets/js/vendor/marked.min.js');
const marked = require(fs.existsSync(MARKED_SRC) ? MARKED_SRC : MARKED_FALLBACK);

// ---------- 配置 ----------
const SITE_URL = (process.env.SITE_URL || 'https://mdvrfaq.com').replace(/\/$/, '');
const VIDEO_BASE = (process.env.VIDEO_BASE || 'https://media.mdvrfaq.com').replace(/\/$/, '');
const SITE_NAME = 'MDVR FAQ';
const BUILD_DATE = new Date().toISOString().slice(0, 10);

// ---------- IndexNow (Bing / Yandex / Seznam 即时收录) ----------
// 固定 key：每次构建保持不变，否则搜索引擎记录的 key 会失效。
const INDEXNOW_KEY = '8f2c1a9b3e4d5f6a7b8c9d0e1f2a3b4c';
const INDEXNOW_HOST = 'mdvrfaq.com';

// ---------- 标题 SEO 增强 ----------
// 上游部分页标题极短（单字/双字，如「屏」「提示音」），SEO 工具判为 too short。
// 策略：核心标题 <12 字符时，从分类名末级补上下文；分类为空则用站点定位兜底。
// 仅影响 <title> 与 og:title（页面内 h1/面包屑保持原始短标题，配合上下文已可读）。
function seoTitle(page) {
  const base = (page.title || '').trim();
  if (base.length >= 12) return base;            // 已足够描述性，不动
  const name = (page.cat_name || '').trim();
  const leaf = name.includes('--') ? name.split('--').pop().trim() : name;
  if (leaf && leaf !== base && !base.includes(leaf)) {
    return `${base} - ${leaf}`;
  }
  const isVideo = String(page.section || '').includes('video');
  const pad = isVideo ? '车载录像机教学视频' : '车载录像机使用说明';
  return `${base} - ${pad}`;
}

// ---------- Google Analytics (gtag.js) ----------
// 在每个页面 <head> 之后注入，用于流量统计。GA_ID 即 Google 代码中的衡量 ID。
const GA_ID = 'G-5T43SBNCLL';
const GA_TAG = `<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', '${GA_ID}');
</script>`;

const DIST = path.resolve(__dirname, '../dist');
const ROOT = path.resolve(__dirname, '..');
const TRANSCRIPTS_DIR = path.join(ROOT, 'transcripts');
const CONTENT = path.join(DIST, 'content.json');

// 视频页 id -> 对应文字 FAQ 文档 id（同语言）。用于双向内链：文档页尾"相关视频指南"、视频页尾"相关文字说明"。
// 手动编辑 data/faq-video-map.json 即可调整，无需改代码。
const FAQ_VIDEO_MAP = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'faq-video-map.json'), 'utf8'));
// 反向：文档 id -> 关联视频 id 列表
const DOC_TO_VIDEOS = {};
for (const vid in FAQ_VIDEO_MAP) {
  for (const did of FAQ_VIDEO_MAP[vid]) {
    (DOC_TO_VIDEOS[did] = DOC_TO_VIDEOS[did] || []).push(vid);
  }
}

// 章节元信息: section -> {lang, type, prefix, label, home}
const SECTION_META = {
  zh_docs:   { lang: 'zh', locale: 'zh-CN', type: 'docs',   prefix: '/zh/docs',   label: '中文使用指南', labelEn: 'Chinese Guide',    landingSub: 'MDVR 设备配置 · 平台操作 · 故障排查' },
  en_docs:   { lang: 'en', locale: 'en',    type: 'docs',   prefix: '/en/docs',   label: 'English Guide', labelEn: 'English Guide',  landingSub: 'MDVR setup · platform use · troubleshooting' },
  zh_videos: { lang: 'zh', locale: 'zh-CN', type: 'videos', prefix: '/zh/videos', label: '中文教学视频', labelEn: 'Chinese Tutorials', landingSub: '实操演示 · 安装配置视频' },
  en_videos: { lang: 'en', locale: 'en',    type: 'videos', prefix: '/en/videos', label: 'English Tutorials', labelEn: 'English Tutorials', landingSub: 'Hands-on demos & walkthroughs' },
};
const COUNTERPART = { zh_docs: 'en_docs', en_docs: 'zh_docs', zh_videos: 'en_videos', en_videos: 'zh_videos' };
const PRIMARY_LANG_SECTION = { zh_docs: 'zh_docs', en_docs: 'zh_docs', zh_videos: 'zh_videos', en_videos: 'zh_videos' };

// ---------- 作者联系信息 (全局, 每页显示, 中英文本地化) ----------
const CONTACT = {
  email: 'kwin@citops.com',
  phone: '18682037629',
  author: 'Kwin',
  aboutUrl: '/about/',
  zh: {
    title: '联系作者',
    text: '如果您对本文有任何建议或咨询，欢迎随时联系作者，我们将竭诚为您解答。如果您想更详细了解车载录像产品，也欢迎联系我们。',
    emailLabel: '邮箱',
    phoneLabel: '电话',
  },
  en: {
    title: 'Contact the Author',
    text: 'If you have any suggestions or questions about this article, please feel free to contact the author. We are happy to help. If you would like to learn more about our in-vehicle video recorder (MDVR) products, please feel free to contact the author as well.',
    emailLabel: 'Email',
    phoneLabel: 'Phone',
  },
};

// ---------- 友情链接 (全站页脚, 中英文一致) ----------
const FRIENDLY_LINKS = [
  { name: 'citops.com', url: 'https://citops.com' },
  { name: 'mdvr.ai', url: 'https://mdvr.ai' },
  { name: 'ptzdome.cn', url: 'https://ptzdome.cn' },
  { name: 'pixconvert.cn', url: 'https://pixconvert.cn' },
];
function renderFooter(lang) {
  const label = lang === 'en' ? 'Friendly Links' : '友情链接';
  const links = FRIENDLY_LINKS.map((l) =>
    `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.name)}</a>`
  ).join('');
  return `<footer class="site-footer">
  <div class="footer-inner">
    <span class="footer-label">${esc(label)}</span>
    <nav class="footer-links" aria-label="${esc(label)}">${links}</nav>
    <span class="footer-label">${lang === 'en' ? 'Site' : '本站'}</span>
    <nav class="footer-links" aria-label="${lang === 'en' ? 'Site' : '本站'}"><a href="${CONTACT.aboutUrl}">${lang === 'en' ? 'About' : '关于本站'}</a><a href="${lang === 'en' ? '/guides/en/' : '/guides/'}">${lang === 'en' ? 'Guides' : '实战指南'}</a><a href="${lang === 'en' ? '/en/topics/platform/' : '/zh/topics/platform/'}">${lang === 'en' ? 'Topics' : '文档主题'}</a><a href="${lang === 'en' ? '/downloads/en/' : '/downloads/'}">${lang === 'en' ? 'Downloads' : '软件下载'}</a><a href="${lang === 'en' ? '/search/en/' : '/search/'}">${lang === 'en' ? 'Search' : '站内搜索'}</a></nav>
  </div>
</footer>`;
}

// ---------- 产品选型板块 (Products) ----------
// 由 tools/products.js 通过依赖注入提供渲染与媒体收集逻辑
const createProducts = require('./products');
const GUIDE_LIST = require('./guides');
const GEO_ENRICH = require('./geo-enrich');
let PROD = createProducts({ esc, SITE_URL, SITE_NAME, renderHeaderNav, renderSidebarSections, renderContact, renderFooter, GA_TAG, CONTACT_EMAIL: CONTACT.email });
function renderContact(lang) {
  const c = CONTACT[lang] || CONTACT.zh;
  return `<aside class="contact-callout" aria-label="${esc(c.title)}">
  <div class="contact-ico" aria-hidden="true">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16v16H4z" opacity="0"/><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
  </div>
  <div class="contact-body">
    <strong class="contact-title">${esc(c.title)}</strong>
    <p class="contact-text">${esc(c.text)}</p>
    <div class="contact-links">
      <a class="contact-email" href="mailto:${esc(CONTACT.email)}">✉ ${esc(c.emailLabel)}: ${esc(CONTACT.email)}</a>
      <a class="contact-phone" href="tel:+86${esc(CONTACT.phone)}">☎ ${esc(c.phoneLabel)}: +86 ${esc(CONTACT.phone)}</a>
    </div>
  </div>
</aside>`;
}

// ---------- 工具 ----------
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function stripMd(s) {
  return String(s || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`>#~]/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function makeDesc(md) {
  const t = stripMd(md).replace(/\[TOC\]/gi, '').trim();
  return t.length > 155 ? t.slice(0, 152).trim() + '…' : t;
}
function slugify(s, i) { return 'h-' + i; }

function pageUrl(section, id) { return `${SECTION_META[section].prefix}/${id}/`; }
function pageAbsUrl(section, id) { return SITE_URL + pageUrl(section, id); }

// ---------- 加载数据 ----------
const data = JSON.parse(fs.readFileSync(CONTENT, 'utf8'));
const pages = data.pages;
const nav = data.nav;

// id -> 出现的章节
const idSections = {};
for (const id in pages) {
  const s = pages[id].section;
  (idSections[id] = idSections[id] || new Set()).add(s);
}

// 上游中英页 ID 不一致时的显式配对：用于 hreflang、x-default 与顶部语言切换按钮
// 未列出的页仍按同 ID 自动配对；这里只补语义完全对应的译文页。
const EXPLICIT_PAIRS = {
  '703': '704', '704': '703', // 服务端-数据迁移到另外一台服务器
  '708': '709', '709': '708', // 服务端-邮件配置推送订阅使用
  '711': '712', '712': '711', // 低功耗待机唤醒使用配置
  '344': '702', '702': '344', // 服务端-实时数据库迁移
  '674': '675', '675': '674', // 扫码快速上线配置
};
function counterpartPage(page) {
  const cSec = COUNTERPART[page.section];
  if (!cSec) return null;
  const pid = EXPLICIT_PAIRS[String(page.id)] || String(page.id);
  const cp = pages[pid];
  return cp && cp.section === cSec ? cp : null;
}

// 每个章节的扁平顺序(用于上/下篇)
function flatOrder(sectionNav) {
  const ids = [];
  (sectionNav.top_pages || []).forEach(p => ids.push(String(p.id)));
  (function walk(cats) {
    (cats || []).forEach(c => {
      (c.pages || []).forEach(p => ids.push(String(p.id)));
      walk(c.subcatalogs);
    });
  })(sectionNav.catalogs);
  return ids;
}
const orderIndex = {}; // section -> {id:index}
for (const s in nav) orderIndex[s] = {};
for (const s in nav) {
  flatOrder(nav[s]).forEach((id, i) => { orderIndex[s][id] = i; });
}

// 每个章节首页(用于导航/落地页)
function firstPageOf(section) {
  const ids = flatOrder(nav[section]);
  return ids.length ? ids[0] : null;
}

// ---------- FAQ↔产品 关联映射（"不喧宾夺主"：产品靠 FAQ 曝光） ----------
// 型号 → 链接（用于文档正文内联产品链接）
const modelToProduct = {};
for (const it of PROD.ITEMS) {
  const code = (it.modelCode || '').trim();
  if (code) modelToProduct[it.lang + '|' + code] = { id: it.id, url: '/products/item/' + it.id + '/', code };
}
// 文档 → 产品（用于产品页"相关文档"回链）
const docsForProduct = {};
for (const id in pages) {
  const p = pages[id];
  const lang = SECTION_META[p.section] ? SECTION_META[p.section].lang : null;
  if (!lang) continue;
  const txt = stripMd(p.content);
  for (const it of PROD.ITEMS) {
    if (it.lang !== lang) continue;
    const code = (it.modelCode || '').trim();
    if (!code || txt.indexOf(code) === -1) continue;
    (docsForProduct[it.id] = docsForProduct[it.id] || []).push({ url: pageUrl(p.section, id), title: p.title });
  }
}
// 重建 PROD 注入 docsForProduct（工厂无副作用，安全重建）
PROD = createProducts({ esc, SITE_URL, SITE_NAME, renderHeaderNav, renderSidebarSections, renderContact, renderFooter, GA_TAG, CONTACT_EMAIL: CONTACT.email, docsForProduct });

// ---------- Markdown 预处理 + 渲染 ----------
marked.setOptions({ gfm: true, breaks: false });

function preprocess(md) {
  let s = md;
  // 不间断空格 NBSP(U+00A0) 归一为普通空格。源数据大量使用 NBSP（尤其步骤 "1.\u00a0对准"），
  // 而 CommonMark 不把 NBSP 视为列表项的合法分隔空格，会导致 "N. " 步骤无法被识别为有序列表。
  s = s.replace(/\u00a0/g, ' ');
  s = s.replace(/\[TOC\]/gi, '');
  // 剥离原平台自动追加的“说明”版权/旧联系方式声明块（含冲突的旧邮箱 707953684@qq.com / 电话 18145839719）。
  // 该块以“## 说明”标题开头、以“联系电话：18145839719”结尾；已存在统一全局联系模块，故整体移除。
  s = s.replace(/##\s*\*{0,2}说明\*{0,2}[^\n]*[\s\S]*?联系电话[：:]\s*18145839719[^\n]*\n?/g, '');
  // 修正缺失空格的 ATX 标题：#####X -> ##### X（避免被当成纯文本，如 LED 状态页）
  // 仅在“# 号后紧跟非 # 非空白字符”时才补空格，避免破坏正常标题(如 ### X)
  s = s.replace(/^(#{1,6})([^#\s])/gm, '$1 $2');
  // 整句被误标为标题：源数据常把一整段说明/警告用 ###/##### 包成标题（如 274 的“注意：如果从设备拔出…”，
  // 322 的“路由功能简介：即本设备可连接互联网…”，91 的“使用AI司机人脸识别功能需要先满足以下几个前提条件！”），
  // 渲染成巨型标题破坏排版。判定：标题文本含“，。；！”（多分句/整句/感叹）则去 # 号转为正文段落；
  // 疑问句（FAQ 小标题，如 318 的“如何在设备端触发一个报警？”）与短标签（含“：”的“操作步骤：”等）
  // 保留为标题，避免误伤合法层级。
  s = s.replace(/^(#{1,6})\s+(.+)$/gm, function (m, h, txt) {
    if (/[，。；！]/.test(txt)) return txt;
    return m;
  });
  // 过深的标题(#####/######)在正文里会被渲染成过小的 h5/h6 副标题，且常与上层 ### 形成倒置层级
  // （如 “Back panel / Front panel / Device DEBUG port” 变成不起眼的小标题，323 页甚至出现 ### 父级比 ##### 子级还大的倒置）。
  // 整体抬升两级：###### -> ####、##### -> ###，使章节标签清晰、层级合理；#～#### 保持不变。
  s = s.replace(/^(#{6})\s/gm, '#### ');
  s = s.replace(/^(#{5})\s/gm, '### ');
  // “·” / “•” 项目符号行 -> 标准 Markdown 无序列表
  s = s.replace(/^[·•]\s+/gm, '- ');
  // 中文数字枚举（行首 "1、" / "2）" / "（3）"）-> 标准 Markdown 有序列表
  // 否则 marked 不识别，导致步骤与图片挤进同一段、排版崩溃
  s = s.replace(/^[ \t]*[（(]?(\d+)[、）)]\s*/gm, '$1. ');
  // 小数步骤 "1.1" / "1.3.1" / "2.3.4"（行首 N.M[.K…] 形式，末级后常紧跟中文无空格）-> 加粗引导 "**1.3.1** "。
  // markdown 不认 "1.3.1" 为列表项；旧规则只匹配两级(1.3)会把 "1.3.1" 拆成 "1.3 .1"（如 zh/docs/146）。
  // 改为匹配多级小数整体，与配图/正文清晰分隔，且 (?!\d) 防止误伤版本号(如 1.10)。
  s = s.replace(/^(\d+(?:\.\d+)+)(?!\d)\s*(\S)/gm, '**$1** $2');
  // 步骤写成 "1.Enter" / "2.Select"（数字点与文字间无空格）-> 补空格为 "1. Enter"。
  // marked 要求 "N. " 才认作有序列表项，否则整段步骤塌成一个 <p>（如 en/docs/194 等 77 页）。
  s = s.replace(/^(\d+)\.(\S)/gm, '$1. $2');
  // 步骤用竖线 " | " 拼接在同一行（如 "1. 对准… |  | 2. 按… | 3. 进入…"，常见于 zh/docs/173/247/318 等），
  // 导致全部塌进一个 <p>。把"步骤之间的 |"（含双竖线 |  | ）替换为换行，让 marked 拆成有序列表各项。
  // 用 ^ 锚定行首步骤，可避免误伤表格行（表格行以 | 开头，其内 | 不在行首步骤后）。
  s = s.replace(/^(\d+\.\s[^|\n]*?)(?:\s*\|\s*)+(?=\d+\.\s)/gm, '$1\n');
  // 行首 "N. " 步骤前补空行：CommonMark 规定非 "1." 开头的有序列表不能"打断"上一段落，
  // 若步骤（如 6. 7. 或 3. 4. 5.）紧跟在上文（如 "答：…"）无空行，会被并入同一 <p>。
  // 补空行让每个步骤成为独立块，marked 即可正确生成有序列表。表格行/标题/加粗步骤不受影响（不以数字开头）。
  s = s.replace(/^(\d+\.\s)/gm, '\n$1');
  // 图片与相邻文字分离：源数据常见“文字/代码/说明 紧接 ![](图片) 再紧接 ps:说明/型号标注”无空行，
  // 被 marked 塞进同一个 <p>，图文黏连（如 zh/docs/174 的“code+图+ps”、251 的“图+型号标注”）。
  // 在图片前后补足空行，使每张截图成为独立块、其后的说明/标注成为独立段落，阅读更清晰。
  // 排除：后/前一行是另一张图(连续截图)、标题(#)、引用(>)、表格行(|)，避免破坏这些结构。
  s = s.replace(/(!\[[^\]]*\]\([^)]*\))\n([^\n!>#|][^\n]*)/g, '$1\n\n$2');
  s = s.replace(/([^\n!][^\n]*)\n(!\[[^\]]*\]\([^)]*\))/g, '$1\n\n$2');
  // GFM 表格分隔行列数对齐表头：原数据常见表头 4 列、分隔行 3 列（或反之），
  // 导致 marked 拒绝渲染为 <table>。按表头列数重建分隔行。
  s = normalizeTableDelimiter(s);
  // 列表项行与紧跟的图片之间若有空行，合并之，使图片作为懒 continuation 归入 <li> 内
  // （避免生成 <ol><p><img></p></ol> 这种非法结构，也保证步骤与配图紧密对应）
  s = s.replace(/^(\s*(?:\d+\.|\-|\*)\s+.*)\n+(\s*!\[[^\]]*\]\([^)]*\)\s*)$/gm, '$1\n$2');
  // 将 "PWR:…; GPS:…" 这类指标描述按指标拆成独立段落，提升可读性
  s = s.replace(/([;)])\s*(?=[A-Z]{2,4}:)/g, '$1\n\n');
  // 资源路径改为根绝对路径
  s = s.replace(/assets\/images\//g, '/assets/images/');
  s = s.replace(/assets\/videos\//g, VIDEO_BASE + '/');
  // 图片统一发射为 WebP（磁盘上 dist/assets/images 已全量转换为 .webp）
  s = s.replace(/(\/assets\/[^\s"'()>]+\.)(png|jpe?g)\b/gi, '$1webp');
  // 装饰性分隔线（源里常见的 [========] / [--------] 等）-> 语义化 <hr>，
  // 避免被当成字面文本段落。用 <hr> 而非 "---"，以防止被 CommonMark 误判为 setext 二级标题下划线。
  s = s.replace(/^[ \t]*\[[=\-~*.#]{3,}\][ \t]*$/gm, '<hr>');
  // 剔除源数据里的装饰性/错误字符：
  // 1) 连续 2+ 个全角右书名号 》》》（常见于两图之间的冗余符号）。注意：单书名号 《...》 是合法引用，不在其列，故只删连续 >=2 个。
  s = s.replace(/》{2,}/g, '');
  // 2) 连续多余句点 ". . ." -> "."（如 "and so on. . . Note"）
  s = s.replace(/\.\s*\.\s*\./g, '.');
  // 3) 连续全角句点 。。 -> 。
  s = s.replace(/。\s*。/g, '。');
  // 内部 hash 链接改写为干净 URL
  s = s.replace(/\]\(\s*#\/(\w+)\/(\d+)\s*\)/g, (m, sec, pid) => {
    if (SECTION_META[sec]) return `](${SECTION_META[sec].prefix}/${pid}/)`;
    return m;
  });
  return s;
}

// GFM 表格分隔行列数对齐表头：按表头单元格数重建分隔行，保留已有对齐符号
function normalizeTableDelimiter(md) {
  const lines = md.split('\n');
  const countCells = (row) => {
    let t = row.trim();
    if (t.startsWith('|')) t = t.slice(1);
    if (t.endsWith('|')) t = t.slice(0, -1);
    if (t === '') return 1;
    return t.split('|').length;
  };
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    // 分隔行：仅由 | : - 和空白组成，且至少含一个 | 与一个 -
    if (/\|/.test(line) && /-/.test(line) && /^[\s|:-]+$/.test(line)) {
      const header = lines[i - 1];
      if (!header || !header.includes('|')) continue;
      const hCount = countCells(header);
      const delimCells = countCells(line);
      if (delimCells !== hCount) {
        const cells = [];
        const orig = header; // 原分隔行内容（可能含对齐）
        const origParts = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(x => x.trim());
        for (let k = 0; k < hCount; k++) cells.push(origParts[k] && /-/.test(origParts[k]) ? origParts[k] : '---');
        lines[i] = '| ' + cells.join(' | ') + ' |';
      }
    }
  }
  return lines.join('\n');
}

// 清理文本，去除 Markdown 强调/链接语法，避免注入 alt 时破坏图片语法
function cleanText(s) {
  return String(s)
    .replace(/`/g, '').replace(/\*\*/g, '').replace(/\*/g, '').replace(/_/g, '')
    .replace(/[\[\]()]/g, '')          // 防止破坏 ![alt](url) 语法
    .replace(/\s+/g, ' ')
    .trim();
}

// 为内容图片补全 alt（SEO/无障碍）：图片 alt 缺失时，按优先级取
//   1) 紧邻图注（图片后 1~2 行内的短纯文本标签，非标题/列表/图片/外链/句子续写）
//   2) 最近的标题文本
//   3) 页面标题
// 站点图片文件名为哈希值（如 36aea4499c7b24b1.webp），无语义，故必须依赖上下文推导。
function addImageAlt(md, pageTitle) {
  const lines = md.split('\n');
  let lastHeading = '';
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    const hm = line.match(/^(#{1,6})\s+(.+?)\s*$/);
    if (hm) lastHeading = cleanText(hm[2]);
    if (line.indexOf('![') !== -1) {
      let caption = '';
      for (let k = i + 1; k <= i + 2 && k < lines.length; k++) {
        const cand = lines[k];
        if (cand === undefined) break;
        if (cand.trim() === '') continue;                 // 允许隔一个空行
        if (/^#{1,6}\s/.test(cand)) break;                // 遇到标题，交给 heading 逻辑
        if (/!\[|https?:\/\/|\|/.test(cand)) break;       // 含图片/外链/表格，跳过
        if (/^\s*[-*+]\s/.test(cand)) break;              // 无序列表项
        if (/^\s*\d+[.)]\s/.test(cand)) break;            // 有序列表项
        if (/^\s*>/.test(cand)) break;                    // 引用块
        const t = cleanText(cand);
        // 图注应是“短标签”：长度适中，且不是句子续写（含中英文逗号/分号/句号等多判为句子）
        if (t.length >= 2 && t.length <= 30 && !/[，,；;。．！？!?]/.test(t)) caption = t;
        break;
      }
      const alt = (caption || lastHeading || cleanText(pageTitle || '')).slice(0, 80);
      if (alt) line = line.replace(/!\[\]\(/g, '![' + alt + '](');
    }
    out.push(line);
  }
  return out.join('\n');
}

// 给 <video> 注入 poster（缩略图）；文件名与视频 basename 对应，由 build 拷贝到 dist
// 注意：传入的 src 可能已被改写为绝对地址（VIDEO_BASE），故只认 .mp4 的 basename，兼容相对/绝对两种形式
function addVideoPoster(html) {
  return html.replace(/<video\b([^>]*)>/gi, (m, attrs) => {
    if (/\bposter\s*=/.test(attrs)) return m;
    const sm = attrs.match(/src\s*=\s*["']([^"']+\.mp4)["']/i);
    if (!sm) return m;
    const hash = path.basename(sm[1]).replace(/\.mp4$/i, '');
    const poster = SITE_URL + '/assets/video-thumbs/' + hash + '.jpg';
    return `<video${attrs} poster="${poster}">`;
  });
}

// 视频页 description 剔除嵌入的 <video> 标签（含源内容里可能缺尾 `>` 的残缺标签），空则回退标题
function videoDesc(page) {
  const s = makeDesc(page.content)
    .replace(/<[^>]*>/g, '')
    .replace(/<\/?video\b[^>]*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return s || page.title;
}

// 上游正文里硬编码的 pug2 站内链接 -> 本站路径，避免用户跳出到抓取源
const UPSTREAM_LINK_FIX = [
  [/https?:\/\/pug2\.4000329988\.com\/fqa\/web\/tools\/qrconfig-zh\.html/g, '/tools/qrconfig-zh.html'],
  [/https?:\/\/pug2\.4000329988\.com\/fqa\/web\/tools\/qrconfig-en\.html/g, '/tools/qrconfig-en.html'],
  [/https?:\/\/pug2\.4000329988\.com\/fqa\/web\/#\/13\/64/g, '/en/docs/64/'],
  [/https?:\/\/pug2\.4000329988\.com\/fqa\/web\/#\/11\/62/g, '/zh/docs/62/'],
  [/https?:\/\/pug2\.4000329988\.com\/fqa\/server\/index\.php\?s=\/api\/attachment\/visitFile&(?:amp;)?sign=83164cf334653263529513e397bb03b5/g, '/assets/downloads/qrcfg.txt'],
  [/https?:\/\/pug2\.4000329988\.com\/fqa\/server\/index\.php\?s=\/api\/attachment\/visitFile&(?:amp;)?sign=a01a74ec0cbf8d9fe0dc83ad9bc1cb91/g, 'assets/images/tool-qr-print.png'],
  [/https?:\/\/pug2\.4000329988\.com\/fqa\/(?:web\/)?/g, '/zh/docs/62/'],
];

function renderContent(md, pageTitle, lang) {
  md = String(md || '');
  for (const [re, to] of UPSTREAM_LINK_FIX) md = md.replace(re, to);
  const html = marked.parse(addImageAlt(preprocess(md), pageTitle));
  // 给 h2-h4 加 id，给 img 加懒加载，给 video 加 preload=metadata
  let n = 0;
  let out = html.replace(/<h([2-4])>/g, (m, lvl) => `<h${lvl} id="${slugify('', ++n)}">`);
  out = out.replace(/<img\s/g, '<img loading="lazy" decoding="async" ');
  out = out.replace(/<video\s/g, '<video preload="metadata" ');
  out = addVideoPoster(out);
  // 给每个代码块加「一键复制」按钮（中英按语言出文案），方便复制配置/查询参数
  const copyLabel = lang === 'en' ? 'Copy' : '复制';
  const copyAria = lang === 'en' ? 'Copy code' : '复制代码';
  out = out.replace(/<pre\b([^>]*)>([\s\S]*?)<\/pre>/g,
    (m, attrs, inner) =>
      `<div class="code-block"><button type="button" class="code-copy-btn" data-label="${copyLabel}" aria-label="${copyAria}">${copyLabel}</button><pre${attrs}>${inner}</pre></div>`
  );
  return out;
}

function firstImage(html) {
  const m = html.match(/<img[^>]+src=["']([^"']+)["']/);
  return m ? m[1] : '';
}

// ---------- FAQ 检测 (GEO) ----------
function detectFAQ(md) {
  const qa = [];
  const lines = md.split(/\r?\n/);
  let curQ = null, curA = [];
  const isQ = s => /^\s*(?:\*\*)?(?:问|Q|Question)\b[:：]?/i.test(s);
  const isA = s => /^\s*(?:\*\*)?(?:答|A|Answer)\b[:：]?/i.test(s);
  for (const ln of lines) {
    if (isQ(ln)) {
      if (curQ && curA.length) qa.push([curQ, curA.join(' ')]);
      curQ = stripMd(ln); curA = [];
    } else if (isA(ln)) {
      if (curQ === null) curQ = '';
      curA.push(stripMd(ln));
    } else if (curQ !== null && ln.trim()) {
      curA.push(stripMd(ln));
    }
  }
  if (curQ && curA.length) qa.push([curQ, curA.join(' ')]);
  return qa.length >= 2 ? qa : null;
}

// ---------- 问答型页面判定（放宽 FAQPage 覆盖）----------
// 标题本身是"问题/故障排查"形态的页面（如"录像相关--不识别SD卡或硬盘"、"GPS不定位排查方法"），
// 用页题作问题、首段作答案，注入单组 FAQPage 结构化数据，提升 AI 搜索的问答抽取率。
const QUESTION_TITLE_RE = /问题|排查|失败|无法|不能|不识别|不上报|不上|不成功|不显示|无画面|错误|异常|如何|怎么|怎样|为什么|什么原因|？|\?|cannot|can't|fail(?:ed|ure)?|not\s+(?:work|working|recognized|connect(?:ing|ed)?|display|save|upload|locate)|\bissue\b|\berror\b|\bproblem\b|troubleshoot|why|\bhow\s+to\b/i;
function isQuestionPage(page) {
  return QUESTION_TITLE_RE.test(String(page.title || ''));
}

// ---------- 侧边栏渲染 ----------
// 文档正文内联产品链接：把型号自动链接到产品页（避开标签与已有链接）
function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function linkifyProducts(html, lang) {
  const list = [];
  for (const k in modelToProduct) if (k.indexOf(lang + '|') === 0) list.push(modelToProduct[k]);
  if (!list.length) return html;
  const codes = list.map((m) => m.code).sort((a, b) => b.length - a.length).map(escRe);
  const re = new RegExp('(' + codes.join('|') + ')', 'g');
  let inLink = false;
  return html.replace(/(<a\b[^>]*>)|(<\/a>)|(<[^>]+>)|([^<]+)/gi,
    (m, openA, closeA, tag, text) => {
      if (openA) { inLink = true; return m; }
      if (closeA) { inLink = false; return m; }
      if (tag) return m;
      if (!text) return m;
      return inLink ? text : text.replace(re, (code) => {
        const pm = list.find((x) => x.code === code);
        return '<a class="pd-inline" href="' + pm.url + '">' + code + '</a>';
      });
    });
}

function renderSidebar(section, activeId, lang) {
  const sec = nav[section];
  let h = renderSidebarSections(section, lang);
  h += '<nav class="nav-tree" aria-label="文档导航">';
  (sec.top_pages || []).forEach(p => {
    const id = String(p.id);
    h += `<a class="nav-tree-link ${id === activeId ? 'active' : ''}" href="${esc(pageUrl(section, id))}">${esc(p.title)}</a>`;
  });
  h += renderCatalogs(sec.catalogs || [], activeId);
  h += '</nav>';
  return h;
}
function renderCatalogs(cats, activeId) {
  let h = '';
  (cats || []).forEach(c => {
    h += '<div class="nav-tree-item">';
    h += `<div class="nav-tree-toggle" role="button" tabindex="0">${esc(c.name)}<span class="chevron">▾</span></div>`;
    h += '<div class="nav-tree-children">';
    (c.pages || []).forEach(p => {
      const id = String(p.id);
      h += `<a class="nav-tree-page ${id === activeId ? 'active' : ''}" href="${esc(pageUrl(p.section, id))}">${esc(p.title)}</a>`;
    });
    if (c.subcatalogs && c.subcatalogs.length) h += renderCatalogs(c.subcatalogs, activeId);
    h += '</div></div>';
  });
  return h;
}

// ---------- 顶部导航 ----------
function renderHeaderNav(activeSection, lang) {
  let h = '';
  for (const s in SECTION_META) {
    const fp = firstPageOf(s);
    if (!fp) continue;
    const active = s === activeSection ? ' active' : '';
    h += `<div class="nav-item"><a class="${active}" href="${esc(pageUrl(s, fp))}">${esc(SECTION_META[s].label)}</a></div>`;
  }
  const accActive = activeSection === 'products' ? ' active' : '';
  const prodLang = lang === 'en' ? 'zh' : 'en';
  h += `<div class="nav-item"><a class="${accActive} nav-accessories" href="/products/${prodLang}/">产品选型 / Products</a></div>`;
  return h;
}

// 移动端侧边栏顶部的板块切换（PC 端隐藏，靠顶部导航即可）
// 按「使用指南 / 教学视频」分组，2 列紧凑网格；产品选型单列降权
function renderSidebarSections(activeSection, lang) {
  const groups = [
    { label: '使用指南', items: [['zh_docs', '中文使用指南'], ['en_docs', 'English Guide']] },
    { label: '教学视频', items: [['zh_videos', '中文教学视频'], ['en_videos', 'English Tutorials']] },
  ];
  let h = '<div class="sidebar-sections"><div class="sidebar-sections-title">全部板块</div>';
  for (const g of groups) {
    h += `<div class="sec-group"><div class="sec-group-label">${esc(g.label)}</div><div class="sec-grid">`;
    for (const [s, text] of g.items) {
      const fp = firstPageOf(s);
      if (!fp) continue;
      const active = s === activeSection ? ' active' : '';
      h += `<a class="sidebar-section-link${active}" href="${esc(pageUrl(s, fp))}">${esc(text)}</a>`;
    }
    h += '</div></div>';
  }
  const accActive = activeSection === 'products' ? ' active' : '';
  const prodLang = lang === 'en' ? 'zh' : 'en';
  h += `<a class="sidebar-section-link sec-accessories${accActive}" href="/products/${prodLang}/">产品选型 / Products</a>`;
  h += '</div>';
  return h;
}

// ---------- JSON-LD ----------
function jsonLd(page, renderedHtml, faq) {
  const m = SECTION_META[page.section];
  const canonical = pageAbsUrl(page.section, page.id);
  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: page.title,
      inLanguage: m.locale,
      articleSection: page.cat_name || '',
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
      publisher: {
        '@type': 'Organization',
        name: SITE_NAME,
        logo: { '@type': 'ImageObject', url: SITE_URL + '/assets/og-cover.png' },
        sameAs: FRIENDLY_LINKS.map((l) => l.url),
      },
      author: { '@type': 'Person', name: CONTACT.author, email: CONTACT.email, url: SITE_URL + CONTACT.aboutUrl },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: m.label, item: SITE_URL + m.prefix + '/' },
        { '@type': 'ListItem', position: 2, name: page.cat_name || m.label, item: canonical },
        { '@type': 'ListItem', position: 3, name: page.title, item: canonical },
      ],
    },
  ];
  if (faq) {
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    });
  }
  // 视频页补充 VideoObject 结构化数据（缩略图 + 视频地址），利于 Google 视频搜索索引
  if (page.section.endsWith('videos')) {
    const vm = renderedHtml.match(/<video\b[^>]*src=["']([^"']+)["']/i);
    if (vm) {
      const src = vm[1];
      const hash = path.basename(src).replace(/\.mp4$/i, '');
      const contentUrl = src.startsWith('http') ? src : (VIDEO_BASE + '/' + src.replace(/^assets\/videos\//, ''));
      const thumbUrl = SITE_URL + '/assets/video-thumbs/' + hash + '.jpg';
      ld.push({
        '@context': 'https://schema.org',
        '@type': 'VideoObject',
        name: page.title,
        description: videoDesc(page),
        thumbnailUrl: [thumbUrl],
        contentUrl: contentUrl,
        uploadDate: BUILD_DATE + 'T00:00:00+08:00',
        publisher: { '@type': 'Organization', name: SITE_NAME },
      });
    }
  }
  return ld.map(o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n  ');
}

// 文档页/视频页双向内链区块：文档页尾推荐相关视频，视频页尾推荐相关文字说明
function relatedSection(page) {
  const meta = SECTION_META[page.section];
  if (!meta) return '';
  const isDoc = page.section === 'zh_docs' || page.section === 'en_docs';
  const isVideo = page.section === 'zh_videos' || page.section === 'en_videos';
  if (!isDoc && !isVideo) return '';

  let ids, heading, intro, cls;
  if (isDoc) {
    ids = DOC_TO_VIDEOS[String(page.id)] || [];
    if (!ids.length) return '';
    heading = meta.lang === 'zh' ? '相关视频指南' : 'Related video guides';
    intro = meta.lang === 'zh' ? '本文配套的视频演示，建议结合观看：' : 'Video demonstrations related to this article:';
    cls = 'related-video';
  } else {
    ids = FAQ_VIDEO_MAP[String(page.id)] || [];
    if (!ids.length) return '';
    heading = meta.lang === 'zh' ? '相关文字说明' : 'Related written guides';
    intro = meta.lang === 'zh' ? '本文对应的图文说明，便于对照操作：' : 'Written guides corresponding to this video:';
    cls = 'related-doc';
  }

  const items = ids.map(id => {
    const p = pages[id];
    if (!p) return '';
    return `<li><a href="${esc(pageUrl(p.section, p.id))}">${esc(p.title)}</a></li>`;
  }).filter(Boolean);
  if (!items.length) return '';

  return `<section class="related-box ${cls}" aria-label="${esc(heading)}">\n` +
    `  <h2 class="related-title">${esc(heading)}</h2>\n` +
    `  <p class="related-intro">${esc(intro)}</p>\n` +
    `  <ul class="related-list">${items.join('')}</ul>\n` +
    `</section>`;
}

// 构建期内链矩阵：把新同步/重点页与语义相关的同语言旧页互联，不改上游正文
const RELATED_LINKS = {
  '703': ['344'], '344': ['703'],                       // 数据迁移 ↔ 实时数据库迁移 (zh)
  '708': ['342'], '342': ['708'],                       // 邮件订阅 ↔ 邮件配置说明 (zh)
  '711': ['665'], '665': ['711'],                       // 低功耗待机唤醒 ↔ Gsensor 功能 (zh)
  '704': ['702', '692', '690'], '702': ['704'],         // 迁移到另一台服务器 ↔ 实时迁移 / 备份恢复 / 分布式部署 (en)
  '692': ['704'], '690': ['704'],
  '709': ['689'], '689': ['709'],                       // 邮件订阅 ↔ 服务器端口配置 (en)
  '710': ['228', '229', '666'], '228': ['710'], '229': ['710'], // 主动安全报警类型 ↔ IO 报警 (en)
  '712': ['234', '666'], '234': ['712'], '666': ['710', '712'], // 低功耗待机唤醒 ↔ Gsensor (en)
};

// GEO 增强：在标题下注入「结论先行」摘要块（复用 .guide-tldr 样式）
function geoSummary(page) {
  const g = (GEO_ENRICH[String(page.id)] || {})[SECTION_META[page.section].lang];
  if (!g || !g.tldr || !g.tldr.length) return '';
  const isZh = SECTION_META[page.section].lang === 'zh';
  return `<div class="guide-tldr"><strong>${isZh ? '结论先行' : 'Key takeaways'}</strong><ul>${g.tldr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
}

function relatedDocsSection(page) {
  const isZh = SECTION_META[page.section].lang === 'zh';
  const pid = String(page.id);
  const items = (RELATED_LINKS[pid] || [])
    .map((id) => pages[id])
    .filter(Boolean)
    .map((p) => `<li><a href="${esc(pageUrl(p.section, p.id))}">${esc(p.title)}</a></li>`);
  const topic = topicOf(page);
  const extras = [];
  if (topic.slug === 'platform') {
    extras.push(`<li><a href="${isZh ? '/zh/topics/platform/' : '/en/topics/platform/'}">${isZh ? '平台与注册主题汇总' : 'Platform & Registration topic hub'}</a></li>`);
  } else if (topic.slug === 'alarm-ai') {
    extras.push(`<li><a href="${isZh ? '/zh/topics/alarm-ai/' : '/en/topics/alarm-ai/'}">${isZh ? '报警与 AI 主题汇总' : 'Alarm & AI topic hub'}</a></li>`);
  }
  if (pid === '711' || pid === '712') {
    extras.push(`<li><a href="${isZh ? '/tools/config-gen/' : '/tools/config-gen/en/'}">${isZh ? '配置参数生成工具（含待机唤醒 XML 参数）' : 'Config generator (standby wake-up XML parameters)'}</a></li>`);
  }
  if (pid === '674' || pid === '675') {
    extras.push(`<li><a href="${isZh ? '/tools/qrconfig-zh.html' : '/tools/qrconfig-en.html'}">${isZh ? '扫码快速配置工具（手机生成二维码）' : 'QR quick config tool (generate QR on phone)'}</a></li>`);
    extras.push(`<li><a href="${isZh ? '/tools/config-gen/' : '/tools/config-gen/en/'}">${isZh ? '配置参数生成工具（完整版）' : 'Config generator (full version)'}</a></li>`);
  }
  if (!items.length && !extras.length) return '';
  const heading = isZh ? '延伸阅读' : 'Further reading';
  const intro = isZh ? '与本文相关的操作与配置说明：' : 'Related configuration and troubleshooting guides:';
  return `<section class="related-box related-doc" aria-label="${esc(heading)}">\n` +
    `  <h2 class="related-title">${esc(heading)}</h2>\n` +
    `  <p class="related-intro">${esc(intro)}</p>\n` +
    `  <ul class="related-list">${items.concat(extras).join('')}</ul>\n` +
    `</section>`;
}

function videoTranscript(page) {
  if (page.section !== 'zh_videos' && page.section !== 'en_videos') return '';
  const m = (page.content || '').match(/<video\b[^>]*src=["']([^"']*assets\/videos\/[^"']+\.mp4)["']/i);
  if (!m) return '';
  const hash = path.basename(m[1]).replace(/\.mp4$/i, '');
  const fp = path.join(TRANSCRIPTS_DIR, hash + '.json');
  if (!fs.existsSync(fp)) return '';
  let data;
  try { data = JSON.parse(fs.readFileSync(fp, 'utf8')); } catch (e) { return ''; }
  const segs = data.segments || [];
  if (!segs.length) return '';

  if (data.source === 'asr') {
    const fmt = s => {
      const t = Math.max(0, Math.floor(s || 0));
      const mm = String(Math.floor(t / 60)).padStart(2, '0');
      const ss = String(t % 60).padStart(2, '0');
      return mm + ':' + ss;
    };
    const items = segs.map(s =>
      `<li><span class="ts" data-t="${fmt(s.start)}">[${fmt(s.start)}]</span> <span class="tx">${esc(s.text)}</span></li>`
    ).join('');
    const note = data.lang === 'zh'
      ? '本文字稿由语音识别自动生成，可能存在误差，仅供辅助参考。'
      : 'Auto-generated transcript via speech recognition; may contain errors, for reference only.';
    const heading = data.lang === 'zh' ? '视频文字稿' : 'Video Transcript';
    return `<section class="video-transcript" aria-label="${esc(heading)}">\n` +
      `  <h2 class="vt-title">${esc(heading)}</h2>\n` +
      `  <ol class="transcript-list">${items}</ol>\n` +
      `  <p class="vt-note">${esc(note)}</p>\n</section>`;
  }

  // doc-derived（整理自对应帮助文档，非逐字稿）
  const chapters = segs.map(s =>
    `<div class="vt-chapter"><h3>${esc(s.heading || '')}</h3><p>${esc(s.text || '')}</p></div>`
  ).join('');
  const heading = data.lang === 'zh' ? '视频配套文字说明' : 'Written guide for this video';
  const docLink = `<a href="${esc(data.doc_url)}">${esc(data.doc_title)}</a>`;
  const intro = data.lang === 'zh'
    ? `本视频演示《${docLink}》的操作要点，以下文字整理自对应帮助文档，非逐字稿：`
    : `This video demonstrates the steps from ${docLink}. The text below is summarized from the corresponding help doc (not a verbatim transcript):`;
  return `<section class="video-transcript doc-derived" aria-label="${esc(heading)}">\n` +
    `  <h2 class="vt-title">${esc(heading)}</h2>\n` +
    `  <p class="vt-intro">${intro}</p>\n` +
    `  <div class="vt-chapters">${chapters}</div>\n</section>`;
}

// ---------- 页面模板 ----------
// 每个页面 URL -> 内容图片绝对地址列表（供 sitemap 图片扩展用）
const PAGE_IMAGES = {};

function renderPage(page) {
  const m = SECTION_META[page.section];
  const canonical = pageAbsUrl(page.section, page.id);
  const htmlContent = linkifyProducts(renderContent(page.content, page.title, m.lang), m.lang);
  let faq = detectFAQ(page.content);
  if (!faq && isQuestionPage(page)) {
    const ans = makeDesc(page.content);
    if (ans.length >= 20) faq = [[page.title, ans]];
  }
  const geo = (GEO_ENRICH[String(page.id)] || {})[m.lang] || null;
  if (!faq && geo && geo.faq && geo.faq.length) faq = geo.faq;
  const ogImg = firstImage(htmlContent);
  // 收集本页本地内容图片（sitemap 图片扩展，去重、上限 50 张）
  const imgSet = [];
  const imgRe = /<img[^>]+src="(\/assets\/images\/[^"]+)"/g;
  let im;
  while ((im = imgRe.exec(htmlContent)) !== null) {
    if (imgSet.indexOf(im[1]) === -1 && imgSet.length < 50) imgSet.push(SITE_URL + im[1]);
  }
  PAGE_IMAGES[canonical] = imgSet;

  // 语言/区域 hreflang
  const alt = [];
  const cp = counterpartPage(page);
  // 自身语言声明
  alt.push(`<link rel="alternate" hreflang="${m.lang}" href="${esc(canonical)}">`);
  let xdefault = canonical;
  if (cp) {
    const cpUrl = pageAbsUrl(cp.section, cp.id);
    alt.push(`<link rel="alternate" hreflang="${SECTION_META[cp.section].lang}" href="${esc(cpUrl)}">`);
    // x-default 优先指向英文版，符合国际化惯例
    if (m.lang === 'zh' && SECTION_META[cp.section].lang === 'en') xdefault = cpUrl;
  }
  alt.push(`<link rel="alternate" hreflang="x-default" href="${esc(xdefault)}">`);

  // 上/下篇
  const idx = orderIndex[page.section];
  const pos = idx[String(page.id)];
  const order = flatOrder(nav[page.section]);
  let prev = null, next = null;
  if (pos != null) {
    if (pos > 0) { const pid = order[pos - 1]; prev = pages[pid]; }
    if (pos < order.length - 1) { const pid = order[pos + 1]; next = pages[pid]; }
  }

  const breadcrumb = `<nav class="breadcrumb" aria-label="面包屑">
    <a href="${esc(m.prefix + '/')}">${esc(m.label)}</a><span class="separator">/</span>
    <span>${esc(page.cat_name || '')}</span><span class="separator">/</span>
    <span class="current">${esc(page.title)}</span>
  </nav>`;

  const pageNav = `<nav class="page-nav" aria-label="上一篇/下一篇">
    ${prev ? `<a class="prev" href="${esc(pageUrl(prev.section, prev.id))}"><span class="nav-label">← 上一篇</span><span class="nav-title">${esc(prev.title)}</span></a>` : '<span></span>'}
    ${next ? `<a class="next" href="${esc(pageUrl(next.section, next.id))}"><span class="nav-label">下一篇 →</span><span class="nav-title">${esc(next.title)}</span></a>` : '<span></span>'}
  </nav>`;

  // 语言切换链接
  let langHref = m.prefix + '/' + (firstPageOf(page.section)) + '/';
  if (cp) langHref = pageUrl(cp.section, cp.id);
  const langLabel = m.lang === 'zh' ? 'EN' : '中文';

  const html = `<!DOCTYPE html>
<html lang="${m.locale}" data-theme="light">
<head>
  ${GA_TAG}
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#ffffff" id="themeColorMeta">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <title>${esc(seoTitle(page))} - ${SITE_NAME}</title>
  <meta name="description" content="${esc(makeDesc(page.content))}">
  <link rel="canonical" href="${esc(canonical)}">
  ${alt.join('\n  ')}
  <meta property="og:type" content="article">
  <meta property="og:title" content="${esc(seoTitle(page))}">
  <meta property="og:description" content="${esc(makeDesc(page.content))}">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:site_name" content="${SITE_NAME}">
  ${ogImg ? `<meta property="og:image" content="${esc(ogImg.startsWith('http') ? ogImg : SITE_URL + ogImg)}">` : ''}
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect x='3' y='4' width='18' height='14' rx='2' fill='%232563eb'/%3E%3Cline x1='3' y1='9' x2='21' y2='9' stroke='white' stroke-width='1.5'/%3E%3Cline x1='9' y1='20' x2='15' y2='20' stroke='%232563eb' stroke-width='2'/%3E%3C/svg%3E">
  <link rel="stylesheet" href="/assets/css/style.css?v=17">
  <script>try{var t=localStorage.getItem('theme');if(t)document.documentElement.setAttribute('data-theme',t);}catch(e){}</script>
  ${jsonLd(page, htmlContent, faq)}
</head>
<body>
  <header class="header">
    <div class="header-left">
      <button class="menu-toggle" id="menuToggle" aria-label="切换菜单">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
      </button>
      <a href="/" class="logo">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="14" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="18" x2="12" y2="20"/></svg>
        <span class="logo-text">${SITE_NAME}</span>
      </a>
    </div>
    <nav class="header-nav" id="headerNav">${renderHeaderNav(page.section, m ? m.lang : null)}</nav>
    <div class="header-right">
      <a class="lang-btn" id="langBtn" href="${esc(langHref)}" title="切换语言">${langLabel}</a>
      <button class="theme-btn" id="themeBtn" title="切换主题">
        <svg class="icon-sun" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
        <svg class="icon-moon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
      </button>
      <button class="search-toggle" id="searchToggle" aria-label="搜索文档" title="搜索文档">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      </button>
    </div>
  </header>

  <aside class="sidebar" id="sidebar">
    <div class="search-box">
      <svg class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input type="text" id="searchInput" placeholder="搜索文档..." autocomplete="off">
      <button class="search-clear" id="searchClear" style="display:none;">✕</button>
    </div>
    <div class="search-results" id="searchResults" style="display:none;"></div>
    ${renderSidebar(page.section, String(page.id), m ? m.lang : null)}
  </aside>

  <div class="sidebar-overlay" id="sidebarOverlay"></div>

  <main class="main-content">
    <div class="content-wrapper">
      ${breadcrumb}
      <article class="article">
        <div class="article-content"><h1 class="page-title">${esc(page.title)}</h1>${topicChip(page)}${geoSummary(page)}${htmlContent}${videoTranscript(page)}${relatedSection(page)}${relatedDocsSection(page)}</div>
      </article>
      ${pageNav}
      ${renderContact(m.lang)}
    </div>
  </main>

  ${renderFooter(m.lang)}

  <div class="lightbox" id="lightbox">
    <span class="lightbox-close" id="lightboxClose">✕</span>
    <img class="lightbox-img" id="lightboxImg" src="" alt="">
  </div>

  <button class="back-to-top" id="backToTop" title="回到顶部">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
  </button>

  <script src="/assets/js/app.js?v=13"></script>
</body>
</html>`;
  return html;
}

// ---------- 主题聚合（Topic hubs）----------
// 上游分类碎片化（同一主题中英多种写法），归并为 8 个顶层主题，
// 生成 /zh/topics/<slug>/ 与 /en/topics/<slug>/ 聚合页，强化内链与主题权重。
const TOPICS = [
  {
    slug: 'platform', zh: '平台与注册', en: 'Platform & Registration',
    zhDesc: '通天星 CMSV7、YH 平台的注册上线、账号与车辆管理，以及平台侧功能说明。',
    enDesc: 'Server registration, accounts and vehicle management, and platform-side features for CMSV7 and YH.',
    kw: /平台|注册|registration|cms\s*v7|platform|yh\s*platform/i,
  },
  {
    slug: 'peripherals', zh: '外设与接口', en: 'Peripherals & Interfaces',
    zhDesc: '串口外设、接口状态定义、接线安装等硬件对接与调试。',
    enDesc: 'Serial peripherals, interface status definitions, wiring and hardware integration.',
    kw: /串口|接口状态|接线|serial|interface\s*status|wiring/i,
  },
  {
    slug: 'device-config', zh: '设备配置与工具', en: 'Device Configuration & Tools',
    zhDesc: 'WEB 配置、基本参数、配置工具、参数指令、升级与导入。',
    enDesc: 'WEB configuration, base parameters, configuration tools, parameter commands, upgrade and import.',
    kw: /web\s*配置|web\s*configuration|基本配置|basic\s*configuration|配置工具|configuration\s*tool|参数指令|parameter\s*command|升级|upgrade/i,
  },
  {
    slug: 'alarm-ai', zh: '报警与 AI', en: 'Alarm & AI',
    zhDesc: '报警功能配置，以及 AI / DSM / BSD 等智能识别功能的开启与调参。',
    enDesc: 'Alarm configuration and AI features such as DSM and BSD.',
    kw: /报警|alarm|ai\s*功能|ai\s*function/i,
  },
  {
    slug: 'recording', zh: '录像与编码', en: 'Recording & Encoding',
    zhDesc: '录像计划、编码参数、码流与存储相关设置。',
    enDesc: 'Recording schedules, encoding parameters, streams and storage.',
    kw: /录像|编码|video\s*coding|recording|encoding/i,
  },
  {
    slug: 'network', zh: '网络与通信', en: 'Network & Connectivity',
    zhDesc: '有线/无线网络、拨号与平台连接相关配置。',
    enDesc: 'Wired and wireless networking, dial-up and server connectivity.',
    kw: /网络|network/i,
  },
  {
    slug: 'maintenance', zh: '维护与故障排查', en: 'Maintenance & Troubleshooting',
    zhDesc: '日常维护、常见问题处理与故障定位思路。',
    enDesc: 'Routine maintenance, common issues and troubleshooting.',
    kw: /维护|常见问题|maintenance|common\s*issues|troubleshoot/i,
  },
  {
    slug: 'knowledge', zh: '行业科普与下载', en: 'Knowledge & Downloads',
    zhDesc: '行业基础知识、术语科普、资料下载与功能定制说明。',
    enDesc: 'Industry basics, terminology, downloads and customization notes.',
    kw: /科普|下载|定制|industry\s*science|popular\s*science|download|customization/i,
  },
];

function topicOf(page) {
  const cat = String(page.cat_name || '');
  for (const t of TOPICS) if (t.kw.test(cat)) return t;
  return TOPICS[TOPICS.length - 1];
}

function topicChip(page) {
  if (page.section !== 'zh_docs' && page.section !== 'en_docs') return '';
  const lang = SECTION_META[page.section].lang;
  const t = topicOf(page);
  const base = lang === 'zh' ? '/zh/topics/' : '/en/topics/';
  return `<a class="topic-chip" href="${base + t.slug}/">${lang === 'zh' ? '主题' : 'Topic'} · ${esc(lang === 'zh' ? t.zh : t.en)}</a>`;
}

function topicItems(t, lang) {
  const sec = lang === 'zh' ? 'zh_docs' : 'en_docs';
  return Object.keys(pages).map((k) => pages[k])
    .filter((p) => p.section === sec && topicOf(p).slug === t.slug);
}

function renderTopic(t, lang) {
  const isZh = lang === 'zh';
  const base = isZh ? '/zh/topics/' : '/en/topics/';
  const other = isZh ? 'en' : 'zh';
  const name = isZh ? t.zh : t.en;
  const desc = isZh ? t.zhDesc : t.enDesc;
  const canonical = SITE_URL + base + t.slug + '/';
  const items = topicItems(t, lang);

  const groups = {};
  items.forEach((p) => { const k = p.cat_name || (isZh ? '其他' : 'Other'); (groups[k] = groups[k] || []).push(p); });
  const groupHtml = Object.keys(groups).sort((a, b) => a.localeCompare(b, isZh ? 'zh' : 'en')).map((k) => {
    const list = groups[k].sort((a, b) => String(a.title).localeCompare(String(b.title), isZh ? 'zh' : 'en'));
    return `<section class="topic-group"><h2>${esc(k)}</h2><div class="topic-list">${list.map((p) =>
      `<a class="topic-item" href="${esc(pageUrl(p.section, p.id))}"><span class="topic-item-title">${esc(p.title)}</span><span class="topic-item-desc">${esc(makeDesc(p.content).slice(0, 110))}</span></a>`).join('')}</div></section>`;
  }).join('');

  const others = TOPICS.filter((x) => x.slug !== t.slug)
    .map((x) => `<a class="topic-chip" href="${base + x.slug}/">${esc(isZh ? x.zh : x.en)}</a>`).join('');

  const ld = [
    {
      '@context': 'https://schema.org', '@type': 'CollectionPage',
      name: name, description: desc, url: canonical,
      inLanguage: isZh ? 'zh-CN' : 'en',
      isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: SITE_URL + '/' },
    },
    {
      '@context': 'https://schema.org', '@type': 'ItemList',
      numberOfItems: items.length,
      itemListElement: items.slice(0, 60).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE_URL + pageUrl(p.section, p.id), name: p.title })),
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: isZh ? '使用指南' : 'Guides', item: SITE_URL + (isZh ? '/zh/' : '/en/') },
        { '@type': 'ListItem', position: 2, name, item: canonical },
      ],
    },
  ];

  return `<!DOCTYPE html>
<html lang="${isZh ? 'zh-CN' : 'en'}" data-theme="light">
<head>
  ${GA_TAG}
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#ffffff">
  <title>${esc(name)} - MDVR 文档主题 - ${SITE_NAME}</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${esc(canonical)}">
  <link rel="alternate" hreflang="${isZh ? 'zh-CN' : 'en'}" href="${esc(canonical)}">
  <link rel="alternate" hreflang="${isZh ? 'en' : 'zh-CN'}" href="${esc(SITE_URL + '/' + other + '/topics/' + t.slug + '/')}">
  <link rel="alternate" hreflang="x-default" href="${esc(canonical)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(name)} - ${SITE_NAME}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:image" content="${SITE_URL}/assets/og-cover.png">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect x='3' y='4' width='18' height='14' rx='2' fill='%232563eb'/%3E%3Cline x1='3' y1='9' x2='21' y2='9' stroke='white' stroke-width='1.5'/%3E%3Cline x1='9' y1='20' x2='15' y2='20' stroke='%232563eb' stroke-width='2'/%3E%3C/svg%3E">
  <link rel="stylesheet" href="/assets/css/style.css?v=17">
  <script>try{var th=localStorage.getItem('theme');if(th)document.documentElement.setAttribute('data-theme',th);}catch(e){}</script>
  ${ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n  ')}
</head>
<body class="topic-page">
  <header class="header">
    <div class="header-left">
      <a href="/" class="logo">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="14" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="18" x2="12" y2="20"/></svg>
        <span class="logo-text">${SITE_NAME}</span>
      </a>
    </div>
    <nav class="header-nav" id="headerNav">${renderHeaderNav(null, lang)}</nav>
    <div class="header-right">
      <a class="lang-btn" href="/${other}/topics/${t.slug}/" title="switch language">${isZh ? 'EN' : '中文'}</a>
      <button class="theme-btn" title="theme" onclick="var d=document.documentElement,t=d.getAttribute('data-theme')==='dark'?'light':'dark';d.setAttribute('data-theme',t);try{localStorage.setItem('theme',t)}catch(e){}">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
      </button>
    </div>
  </header>

  <main class="main-content">
    <div class="content-wrapper">
      <nav class="breadcrumb" aria-label="breadcrumb">
        <a href="/">${SITE_NAME}</a><span class="separator">/</span>
        <span>${isZh ? '文档主题' : 'Topics'}</span><span class="separator">/</span>
        <span class="current">${esc(name)}</span>
      </nav>
      <article class="article">
        <div class="article-content">
          <h1 class="page-title">${esc(name)}</h1>
          <p class="topic-intro">${esc(desc)}</p>
          <p class="topic-count">${items.length} ${isZh ? '篇文档' : 'articles'}</p>
          ${groupHtml}
          <section class="topic-others">
            <h2>${isZh ? '其他主题' : 'Other topics'}</h2>
            <div class="topic-chips">${others}</div>
          </section>
        </div>
      </article>
      ${renderContact(lang)}
    </div>
  </main>

  ${renderFooter(lang)}
</body>
</html>`;
}

// ---------- 指南栏目（Guides）----------
const GUIDE_TOPIC = {
  'mdvr-not-recording': 'recording',
  'mdvr-offline': 'platform',
  'mdvr-selection': 'device-config',
  'mdvr-config-workflow': 'device-config',
  'mdvr-gps-drift': 'platform',
};
const TOPIC_BY_SLUG = (s) => TOPICS.find((t) => t.slug === s) || TOPICS[TOPICS.length - 1];

function editorialShell(o) {
  const isZh = o.lang === 'zh';
  const other = isZh ? 'en' : 'zh';
  return `<!DOCTYPE html>
<html lang="${isZh ? 'zh-CN' : 'en'}" data-theme="light">
<head>
  ${GA_TAG}
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#ffffff">
  <title>${esc(o.title)} - ${SITE_NAME}</title>
  <meta name="description" content="${esc(o.desc)}">
  <link rel="canonical" href="${esc(o.canonical)}">
  <link rel="alternate" hreflang="${isZh ? 'zh-CN' : 'en'}" href="${esc(o.canonical)}">
  <link rel="alternate" hreflang="${isZh ? 'en' : 'zh-CN'}" href="${esc(o.altHref)}">
  <link rel="alternate" hreflang="x-default" href="${esc(o.altHref)}">
  <meta property="og:type" content="${o.ogType || 'article'}">
  <meta property="og:title" content="${esc(o.title)} - ${SITE_NAME}">
  <meta property="og:description" content="${esc(o.desc)}">
  <meta property="og:url" content="${esc(o.canonical)}">
  <meta property="og:image" content="${SITE_URL}/assets/og-cover.png">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect x='3' y='4' width='18' height='14' rx='2' fill='%232563eb'/%3E%3Cline x1='3' y1='9' x2='21' y2='9' stroke='white' stroke-width='1.5'/%3E%3Cline x1='9' y1='20' x2='15' y2='20' stroke='%232563eb' stroke-width='2'/%3E%3C/svg%3E">
  <link rel="stylesheet" href="/assets/css/style.css?v=17">
  <script>try{var th=localStorage.getItem('theme');if(th)document.documentElement.setAttribute('data-theme',th);}catch(e){}</script>
  ${(o.ld || []).map((x) => `<script type="application/ld+json">${JSON.stringify(x)}</script>`).join('\n  ')}
</head>
<body class="topic-page guide-page">
  <header class="header">
    <div class="header-left">
      <a href="/" class="logo">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="14" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="18" x2="12" y2="20"/></svg>
        <span class="logo-text">${SITE_NAME}</span>
      </a>
    </div>
    <nav class="header-nav" id="headerNav">${renderHeaderNav(null, o.lang)}</nav>
    <div class="header-right">
      <a class="lang-btn" href="${esc(o.langHref || ('/' + other + '/guides/'))}" title="switch language">${isZh ? 'EN' : '中文'}</a>
      <button class="theme-btn" title="theme" onclick="var d=document.documentElement,t=d.getAttribute('data-theme')==='dark'?'light':'dark';d.setAttribute('data-theme',t);try{localStorage.setItem('theme',t)}catch(e){}">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
      </button>
    </div>
  </header>
  <main class="main-content">
    <div class="content-wrapper">
      <nav class="breadcrumb" aria-label="breadcrumb">
        <a href="/">${SITE_NAME}</a><span class="separator">/</span>
        <a href="${isZh ? '/guides/' : '/guides/en/'}">${isZh ? '使用指南' : 'Guides'}</a><span class="separator">/</span>
        <span class="current">${esc(o.crumb)}</span>
      </nav>
      <article class="article"><div class="article-content">${o.body}</div></article>
      ${renderContact(o.lang)}
    </div>
  </main>
  ${renderFooter(o.lang)}
</body>
</html>`;
}

function renderGuideIndex(lang) {
  const isZh = lang === 'zh';
  const base = isZh ? '/guides/' : '/guides/en/';
  const canonical = SITE_URL + base;
  const items = GUIDE_LIST.filter((g) => !g.draft);
  const cards = items.map((g) => {
    const d = g[lang];
    return `<a class="topic-item guide-card" href="${base}${g.slug}/">
      <span class="topic-item-title">${esc(d.title)}</span>
      <span class="topic-item-desc">${esc(d.desc)}</span></a>`;
  }).join('');
  const ld = [
    {
      '@context': 'https://schema.org', '@type': 'CollectionPage',
      name: isZh ? 'MDVR 实战指南' : 'MDVR Field Guides',
      description: isZh ? '面向车载录像机安装、配置与故障排查的实战指南。' : 'Practical guides for installing, configuring and troubleshooting mobile DVRs.',
      url: canonical, inLanguage: isZh ? 'zh-CN' : 'en',
      isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: SITE_URL + '/' },
    },
    {
      '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: items.length,
      itemListElement: items.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE_URL + base + g.slug + '/', name: g[lang].title })),
    },
  ];
  const body = `<h1 class="page-title">${isZh ? 'MDVR 实战指南' : 'MDVR Field Guides'}</h1>
    <p class="topic-intro">${isZh ? '把常见故障、选型与配置流程整理成可执行的步骤，配合站内文档与在线工具使用。' : 'Common failures, selection and configuration workflows turned into executable steps, cross-linked with the documentation and online tools.'}</p>
    <p class="topic-count">${items.length} ${isZh ? '篇' : 'articles'}</p>
    <div class="topic-list">${cards}</div>`;
  return editorialShell({
    lang, title: isZh ? 'MDVR 实战指南' : 'MDVR Field Guides',
    desc: isZh ? '车载录像机安装、配置、故障排查的实战指南。' : 'Practical guides for mobile DVR installation, configuration and troubleshooting.',
    canonical, altHref: SITE_URL + (isZh ? '/guides/en/' : '/guides/'),
    langHref: isZh ? '/guides/en/' : '/guides/', crumb: isZh ? '全部指南' : 'All guides',
    ogType: 'website', body, ld,
  });
}

function renderGuide(g, lang) {
  const isZh = lang === 'zh';
  const d = g[lang];
  const base = isZh ? '/guides/' : '/guides/en/';
  const canonical = SITE_URL + base + g.slug + '/';
  const altHref = SITE_URL + (isZh ? '/guides/en/' : '/guides/') + g.slug + '/';
  const topic = TOPIC_BY_SLUG(GUIDE_TOPIC[g.slug]);
  const topicHref = (isZh ? '/zh/topics/' : '/en/topics/') + topic.slug + '/';
  const toolHref = isZh ? '/tools/config-gen/' : '/tools/config-gen/en/';
  const faq = d.faq || [];
  const ld = [
    {
      '@context': 'https://schema.org', '@type': 'Article',
      headline: d.title, description: d.desc, inLanguage: isZh ? 'zh-CN' : 'en',
      datePublished: g.date, dateModified: g.date,
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
      author: { '@type': 'Person', name: CONTACT.author, email: CONTACT.email, url: SITE_URL + CONTACT.aboutUrl },
      publisher: {
        '@type': 'Organization', name: SITE_NAME,
        logo: { '@type': 'ImageObject', url: SITE_URL + '/assets/og-cover.png' },
      },
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: isZh ? '使用指南' : 'Guides', item: SITE_URL + base },
        { '@type': 'ListItem', position: 2, name: d.title, item: canonical },
      ],
    },
  ];
  if (faq.length) {
    ld.push({
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    });
  }
  const tldr = `<div class="guide-tldr"><strong>${isZh ? '结论先行' : 'Key takeaways'}</strong><ul>${d.tldr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  const faqHtml = faq.length
    ? `<section class="guide-faq"><h2>${isZh ? '常见问题' : 'FAQ'}</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`
    : '';
  const related = `<section class="guide-related"><h2>${isZh ? '相关阅读' : 'Related'}</h2>
    <div class="topic-chips">
      <a class="topic-chip" href="${topicHref}">${isZh ? '主题' : 'Topic'} · ${esc(isZh ? topic.zh : topic.en)}</a>
      <a class="topic-chip" href="${toolHref}">${isZh ? '配置参数生成工具' : 'Config generator'}</a>
      <a class="topic-chip" href="${isZh ? '/products/zh/' : '/products/en/'}">${isZh ? '产品选型' : 'Product selection'}</a>
    </div></section>`;
  const body = `<h1 class="page-title">${esc(d.title)}</h1>
    <p class="topic-meta">${isZh ? '更新于' : 'Updated'} ${esc(g.date)}</p>
    ${tldr}
    ${marked.parse(d.body || '')}
    ${faqHtml}
    ${related}`;
  return editorialShell({
    lang, title: d.title, desc: d.desc, canonical, altHref,
    langHref: altHref.replace(SITE_URL, ''), crumb: d.title, body, ld,
  });
}

// ---------- 场景配置模板（Templates）----------
const TEMPLATE_LIST = require('./templates');

function renderTemplateIndex(lang) {
  const isZh = lang === 'zh';
  const base = isZh ? '/templates/' : '/templates/en/';
  const canonical = SITE_URL + base;
  const cards = TEMPLATE_LIST.map((t) => {
    const d = t[lang];
    return `<a class="topic-item guide-card" href="${base}${t.slug}/">
      <span class="topic-item-title">${esc(d.title)}</span>
      <span class="topic-item-desc">${esc(d.desc)}</span>
      <span class="tpl-meta">${t.channels} CH · XML</span></a>`;
  }).join('');
  const ld = [
    {
      '@context': 'https://schema.org', '@type': 'CollectionPage',
      name: isZh ? '场景配置模板' : 'Scenario Configuration Templates',
      description: isZh ? '按车型与运营场景整理的 MDVR 配置模板，可下载 XML 并扫码下发。' : 'MDVR configuration templates by vehicle and operation scenario, downloadable as XML and pushed by QR code.',
      url: canonical, inLanguage: isZh ? 'zh-CN' : 'en',
      isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: SITE_URL + '/' },
    },
    {
      '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: TEMPLATE_LIST.length,
      itemListElement: TEMPLATE_LIST.map((t, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE_URL + base + t.slug + '/', name: t[lang].title })),
    },
  ];
  const body = `<h1 class="page-title">${isZh ? '场景配置模板' : 'Scenario Configuration Templates'}</h1>
    <p class="topic-intro">${isZh ? '按车型与运营场景预置的配置骨架：下载 XML，用配置生成器反解析后改成自己的编号与平台地址，再生成二维码现场下发。' : 'Configuration skeletons by vehicle and operation scenario: download the XML, reverse-parse it in the generator, replace IDs and server details, then push it on site by QR code.'}</p>
    <p class="topic-count">${TEMPLATE_LIST.length} ${isZh ? '个场景' : 'scenarios'}</p>
    <div class="topic-list">${cards}</div>
    <section class="tpl-howto"><h2>${isZh ? '怎么用' : 'How to use'}</h2>
      <ol>
        <li>${isZh ? '下载对应场景的 XML。' : 'Download the XML for your scenario.'}</li>
        <li>${isZh ? '打开配置生成器，用「导入配置反解析」把 XML 粘进去。' : 'Open the config generator and reverse-parse the XML.'}</li>
        <li>${isZh ? '替换设备编号、车牌、APN 与平台地址。' : 'Replace device ID, plate, APN and server address.'}</li>
        <li>${isZh ? '生成二维码，设备摄像头扫码下发。' : 'Generate a QR code and scan it with the device camera.'}</li>
      </ol>
      <p><a class="topic-chip" href="${isZh ? '/tools/config-gen/' : '/tools/config-gen/en/'}">${isZh ? '打开配置参数生成工具' : 'Open the config generator'}</a></p>
    </section>`;
  return editorialShell({
    lang, title: isZh ? '场景配置模板' : 'Scenario Configuration Templates',
    desc: isZh ? '两客一危、渣土车、公交、冷链的 MDVR 配置模板，下载 XML 即用。' : 'MDVR configuration templates for passenger, tipper, bus and cold-chain fleets.',
    canonical, altHref: SITE_URL + (isZh ? '/templates/en/' : '/templates/'),
    langHref: isZh ? '/templates/en/' : '/templates/', crumb: isZh ? '全部模板' : 'All templates',
    ogType: 'website', body, ld,
  });
}

function renderTemplate(t, lang) {
  const isZh = lang === 'zh';
  const d = t[lang];
  const base = isZh ? '/templates/' : '/templates/en/';
  const canonical = SITE_URL + base + t.slug + '/';
  const altHref = SITE_URL + (isZh ? '/templates/en/' : '/templates/') + t.slug + '/';
  const xmlHref = '/assets/templates/' + t.xml;
  const ld = [
    {
      '@context': 'https://schema.org', '@type': 'TechArticle',
      headline: d.title, description: d.desc, inLanguage: isZh ? 'zh-CN' : 'en',
      datePublished: t.date, dateModified: t.date,
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
      author: { '@type': 'Person', name: CONTACT.author, email: CONTACT.email, url: SITE_URL + CONTACT.aboutUrl },
      publisher: { '@type': 'Organization', name: SITE_NAME, logo: { '@type': 'ImageObject', url: SITE_URL + '/assets/og-cover.png' } },
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: isZh ? '场景模板' : 'Templates', item: SITE_URL + base },
        { '@type': 'ListItem', position: 2, name: d.title, item: canonical },
      ],
    },
    {
      '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: d.params.length,
      itemList: d.params.map((p) => ({ '@type': 'PropertyValue', name: p[0], value: p[1] })),
    },
  ];
  const rows = d.params.map((p) => `<tr><th>${esc(p[0])}</th><td><code>${esc(p[1])}</code></td><td>${esc(p[2])}</td></tr>`).join('');
  const extras = d.extras.map((x) => `<li>${esc(x)}</li>`).join('');
  const body = `<h1 class="page-title">${esc(d.title)}</h1>
    <p class="topic-meta">${isZh ? '更新于' : 'Updated'} ${esc(t.date)} · ${t.channels} CH</p>
    <p class="topic-intro">${esc(d.intro)}</p>
    <div class="tpl-download">
      <a class="tpl-dl-btn" href="${xmlHref}" download>${isZh ? '下载 XML 模板' : 'Download XML template'}</a>
      <span class="tpl-dl-note">${isZh ? '示例值需替换为你的编号 / 车牌 / APN / 平台地址' : 'Replace the sample values with your own ID, plate, APN and server'}</span>
    </div>
    <section class="tpl-sec"><h2>${isZh ? '模板参数' : 'Template parameters'}</h2>
      <div class="tpl-table-wrap"><table class="tpl-params"><thead><tr><th>${isZh ? '参数' : 'Parameter'}</th><th>${isZh ? '模板值' : 'Value'}</th><th>${isZh ? '说明' : 'Note'}</th></tr></thead><tbody>${rows}</tbody></table></div>
    </section>
    <section class="tpl-sec"><h2>${isZh ? '场景要点' : 'Scenario notes'}</h2><ul class="tpl-extras">${extras}</ul></section>
    <section class="tpl-sec"><h2>${isZh ? '下发流程' : 'Deployment flow'}</h2>
      <ol>
        <li>${isZh ? '下载 XML 并核对参数表。' : 'Download the XML and review the parameter table.'}</li>
        <li>${isZh ? '在配置生成器中导入并反解析，替换编号与平台地址。' : 'Reverse-parse it in the config generator and replace IDs and server details.'}</li>
        <li>${isZh ? '生成二维码，设备摄像头扫码导入。' : 'Generate a QR code and scan it with the device camera.'}</li>
        <li>${isZh ? '在平台侧确认在线、定位与录像。' : 'Confirm online status, GPS and recording on the platform.'}</li>
      </ol>
      <p><a class="topic-chip" href="${isZh ? '/tools/config-gen/' : '/tools/config-gen/en/'}">${isZh ? '配置参数生成工具' : 'Config generator'}</a>
      <a class="topic-chip" href="${isZh ? '/guides/' + t.relatedGuide + '/' : '/guides/en/' + t.relatedGuide + '/'}">${isZh ? '相关指南' : 'Related guide'}</a></p>
    </section>`;
  return editorialShell({
    lang, title: d.title, desc: d.desc, canonical, altHref,
    langHref: altHref.replace(SITE_URL, ''), crumb: d.title, body, ld,
  });
}

// ---------- 软件下载（Downloads）----------
const DOWNLOAD_LIST = require('./downloads');
const dlAbs = (u) => (/^https?:/i.test(u) ? u : SITE_URL + u);

function renderDownloadIndex(lang) {
  const isZh = lang === 'zh';
  const base = isZh ? '/downloads/' : '/downloads/en/';
  const canonical = SITE_URL + base;
  const cards = DOWNLOAD_LIST.map((t) => {
    const d = t[lang];
    return `<a class="topic-item guide-card" href="${base}${t.slug}/">
      <span class="topic-item-title">${esc(d.name)}</span>
      <span class="topic-item-desc">${esc(d.tagline)}</span>
      <span class="tpl-meta">v${esc(t.version)} · ${esc(t.size)} · ${esc(t.os)}</span></a>`;
  }).join('');
  const ld = [
    {
      '@context': 'https://schema.org', '@type': 'CollectionPage',
      name: isZh ? '软件下载' : 'Software Downloads',
      description: isZh ? 'MDVR 局域网配置助手与桌面版配置生成器的官方下载。' : 'Official downloads for the MDVR LAN Assistant and the desktop config generator.',
      url: canonical, inLanguage: isZh ? 'zh-CN' : 'en',
      isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: SITE_URL + '/' },
    },
    {
      '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: DOWNLOAD_LIST.length,
      itemListElement: DOWNLOAD_LIST.map((t, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE_URL + base + t.slug + '/', name: t[lang].name })),
    },
  ];
  const body = `<h1 class="page-title">${isZh ? '软件下载' : 'Software Downloads'}</h1>
    <p class="topic-intro">${isZh ? '两个 Windows 工具：局域网内直接读写设备配置的 Assistant，以及可离线使用的桌面版参数生成器。都提供完整安装包与校验值。' : 'Two Windows tools: the Assistant for reading and writing device configuration on a LAN, and the desktop config generator for offline use. Both ship as full installers with checksums.'}</p>
    <p class="topic-count">${DOWNLOAD_LIST.length} ${isZh ? '个工具' : 'tools'}</p>
    <div class="topic-list">${cards}</div>
    <section class="tpl-howto"><h2>${isZh ? '该选哪个' : 'Which one to use'}</h2>
      <ul class="tpl-extras">
        <li>${isZh ? '设备还没上平台、需要现场改配置：选 MDVR Assistant。' : 'Device not on the platform yet and you need to change settings on site: use MDVR Assistant.'}</li>
        <li>${isZh ? '需要离线生成 config.xml 或二维码：选桌面版配置生成器。' : 'Need to generate config.xml or a QR code offline: use the desktop config generator.'}</li>
        <li>${isZh ? '只是临时改几个参数：直接用网页版配置生成器，免安装。' : 'Only changing a few parameters: use the web generator, no install needed.'}</li>
      </ul>
    </section>`;
  return editorialShell({
    lang, title: isZh ? '软件下载' : 'Software Downloads',
    desc: isZh ? 'MDVR Assistant 局域网配置助手与桌面版配置生成器下载。' : 'Download the MDVR LAN Assistant and the desktop config generator.',
    canonical, altHref: SITE_URL + (isZh ? '/downloads/en/' : '/downloads/'),
    langHref: isZh ? '/downloads/en/' : '/downloads/', crumb: isZh ? '全部软件' : 'All downloads',
    ogType: 'website', body, ld,
  });
}

function renderDownload(t, lang) {
  const isZh = lang === 'zh';
  const d = t[lang];
  const base = isZh ? '/downloads/' : '/downloads/en/';
  const canonical = SITE_URL + base + t.slug + '/';
  const altHref = SITE_URL + (isZh ? '/downloads/en/' : '/downloads/') + t.slug + '/';
  const href = dlAbs(t.url);
  const ld = [
    {
      '@context': 'https://schema.org', '@type': 'SoftwareApplication',
      name: d.name, description: d.desc, applicationCategory: 'BusinessApplication',
      operatingSystem: t.os, softwareVersion: t.version, fileSize: t.size,
      downloadUrl: href, inLanguage: isZh ? 'zh-CN' : 'en', datePublished: t.date,
      author: { '@type': 'Person', name: CONTACT.author, email: CONTACT.email, url: SITE_URL + CONTACT.aboutUrl },
      publisher: { '@type': 'Organization', name: SITE_NAME, logo: { '@type': 'ImageObject', url: SITE_URL + '/assets/og-cover.png' } },
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: isZh ? '软件下载' : 'Downloads', item: SITE_URL + base },
        { '@type': 'ListItem', position: 2, name: d.name, item: canonical },
      ],
    },
  ];
  const feats = d.features.map((x) => `<li>${esc(x)}</li>`).join('');
  const reqs = d.requirements.map((x) => `<li>${esc(x)}</li>`).join('');
  const steps = d.steps.map((x) => `<li>${esc(x)}</li>`).join('');
  const notes = d.notes.map((x) => `<li>${esc(x)}</li>`).join('');
  const ext = t.external ? ' target="_blank" rel="noopener"' : ' download';
  const body = `<h1 class="page-title">${esc(d.name)}</h1>
    <p class="topic-meta">${isZh ? '版本' : 'Version'} ${esc(t.version)} · ${esc(t.size)} · ${esc(t.os)} · ${isZh ? '更新于' : 'Updated'} ${esc(t.date)}</p>
    <p class="topic-intro">${esc(d.intro)}</p>
    <div class="dl-hero">
      <a class="dl-btn" href="${esc(href)}"${ext}>${isZh ? '下载 Windows 安装包' : 'Download Windows installer'}</a>
      <div class="dl-facts">
        <span>${isZh ? '版本' : 'Version'} ${esc(t.version)}</span>
        <span>${esc(isZh ? t.size : t.sizeEn)}</span>
        <span>${esc(t.os)}</span>
      </div>
      <div class="dl-sha">SHA256: <code>${esc(t.sha256)}</code></div>
    </div>
    <section class="tpl-sec"><h2>${isZh ? '功能' : 'Features'}</h2><ul class="tpl-extras">${feats}</ul></section>
    <section class="tpl-sec"><h2>${isZh ? '系统要求' : 'Requirements'}</h2><ul class="tpl-extras">${reqs}</ul></section>
    <section class="tpl-sec"><h2>${isZh ? '使用步骤' : 'Getting started'}</h2><ol class="dl-steps">${steps}</ol></section>
    <section class="tpl-sec"><h2>${isZh ? '注意事项' : 'Notes'}</h2><ul class="tpl-extras">${notes}</ul></section>
    <section class="tpl-sec"><h2>${isZh ? '相关' : 'Related'}</h2>
      <div class="topic-chips">
        <a class="topic-chip" href="${isZh ? '/tools/config-gen/' : '/tools/config-gen/en/'}">${isZh ? '网页版配置生成器' : 'Web config generator'}</a>
        <a class="topic-chip" href="${isZh ? '/templates/' : '/templates/en/'}">${isZh ? '场景配置模板' : 'Scenario templates'}</a>
        <a class="topic-chip" href="${isZh ? '/guides/' : '/guides/en/'}">${isZh ? '实战指南' : 'Field guides'}</a>
      </div>
    </section>`;
  return editorialShell({
    lang, title: d.name, desc: d.desc, canonical, altHref,
    langHref: altHref.replace(SITE_URL, ''), crumb: d.name, body, ld,
  });
}

// ---------- 落地页 ----------
const SEARCH_HOT = {
  zh: ['扫码配置', '不录像', 'ADAS', 'DSM', 'BSD', '平台注册', 'GPS', '升级固件', '低功耗唤醒', '服务器端口'],
  en: ['QR code', 'not recording', 'ADAS', 'DSM', 'BSD', 'registration', 'GPS', 'firmware upgrade', 'standby wake-up', 'server port'],
};
const SEARCH_RECENT_IDS = ['711', '712', '674', '675', '703', '704', '708', '709'];
function renderLanding() {
  const zhDoc = firstPageOf('zh_docs'), enDoc = firstPageOf('en_docs');
  const zhVid = firstPageOf('zh_videos'), enVid = firstPageOf('en_videos');
  const html = `<!DOCTYPE html>
<html lang="zh-CN" data-theme="light">
<head>
  ${GA_TAG}
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#ffffff">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <title>${SITE_NAME} - MDVR 车载录像机 使用指南与教学视频中心</title>
  <meta name="description" content="${SITE_NAME} 提供 MDVR（车载录像机）/ Mobile DVR 终端设备及监控平台的使用指南与教学视频，涵盖设备配置、平台操作、故障排查、安装演示等常见问题解答。">
  <link rel="canonical" href="${SITE_URL}/">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${SITE_NAME}">
  <meta property="og:description" content="MDVR（车载录像机）使用指南与教学视频中心：设备配置、平台操作、故障排查、安装演示">
  <meta property="og:url" content="${SITE_URL}/">
  <meta property="og:image" content="${SITE_URL}/assets/og-cover.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${SITE_URL}/assets/og-cover.png">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect x='3' y='4' width='18' height='14' rx='2' fill='%232563eb'/%3E%3Cline x1='3' y1='9' x2='21' y2='9' stroke='white' stroke-width='1.5'/%3E%3Cline x1='9' y1='20' x2='15' y2='20' stroke='%232563eb' stroke-width='2'/%3E%3C/svg%3E">
  <link rel="stylesheet" href="/assets/css/style.css?v=17">
  <script>try{var t=localStorage.getItem('theme');if(t)document.documentElement.setAttribute('data-theme',t);}catch(e){}</script>
  <script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'WebSite',
    name: SITE_NAME, url: SITE_URL,
    description: 'MDVR（车载录像机）使用指南与教学视频中心：设备配置、平台操作、故障排查、安装演示',
  })}</script>
  <style>
    .landing{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;min-height:100vh;gap:24px;padding:56px 24px 48px;text-align:center;
      background:linear-gradient(180deg, var(--color-primary-light, #eef2ff) 0%, var(--color-bg) 320px);}
    .landing h1{font-size:52px;line-height:1.1;font-weight:800;letter-spacing:-0.5px;margin-bottom:12px;color:var(--color-text);}
    .landing p{font-size:18px;line-height:1.6;color:var(--color-text-secondary);max-width:580px;}
    .lang-cards{display:grid;grid-template-columns:repeat(2,minmax(190px,240px));gap:18px;justify-content:center;width:100%;max-width:560px;}
    .lang-card{padding:24px 26px;border:1px solid var(--color-border);border-left:4px solid var(--color-primary);border-radius:12px;transition:all .2s;background:var(--color-bg);text-align:left;}
    .lang-card:hover{border-color:var(--color-primary);box-shadow:0 10px 28px var(--color-shadow);transform:translateY(-3px);background:var(--color-primary-light, #eef2ff);}
    .lang-card .big{font-size:24px;font-weight:700;color:var(--color-text);margin-bottom:6px;}
    .lang-card .sub{font-size:13.5px;line-height:1.55;color:var(--color-text-secondary);}
    .acc-note{font-size:12px;color:var(--color-text-tertiary);letter-spacing:.5px;text-transform:uppercase;margin-top:6px;}
    .acc-entry{display:flex;align-items:center;gap:16px;padding:18px 26px;border:1px solid var(--color-border);border-radius:12px;background:var(--color-bg);transition:all .2s;max-width:560px;width:100%;text-align:left;}
    .acc-entry:hover{box-shadow:0 2px 10px var(--color-shadow);transform:translateY(-1px);border-color:var(--color-primary);}
    .acc-entry .ico{flex:0 0 auto;width:40px;height:40px;border-radius:10px;background:var(--color-bg-tertiary);color:var(--color-text-secondary);display:flex;align-items:center;justify-content:center;}
    .acc-entry .txt{flex:1;}
    .acc-entry .big{font-size:17px;font-weight:600;color:var(--color-text);margin-bottom:3px;display:flex;align-items:center;gap:9px;flex-wrap:wrap;}
    .acc-entry .tag{font-size:11px;font-weight:700;letter-spacing:.5px;background:var(--color-bg-tertiary);color:var(--color-text-secondary);padding:2px 8px;border-radius:20px;}
    .acc-entry .sub{font-size:12.5px;color:var(--color-text-secondary);line-height:1.6;}
    .acc-entry .arrow{flex:0 0 auto;color:var(--color-text-tertiary);font-size:20px;}
    @media (max-width:560px){
      .landing h1{font-size:34px;}
      .lang-cards{grid-template-columns:1fr;max-width:320px;}
      .acc-entry{padding:18px 20px;gap:13px;}
      .acc-entry .arrow{display:none;}
    }
  </style>
</head>
<body>
  <div class="landing">
    <div>
      <h1>${SITE_NAME}</h1>
      <p>MDVR / Mobile DVR 车载录像终端 · 使用指南与教学视频中心</p>
    </div>
    <div class="home-search-wrap" id="homeSearchWrap">
      <form class="home-search-form" id="homeSearchForm" role="search">
        <div class="search-box home-search-box">
          <svg class="search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" id="searchInput" placeholder="搜 MDVR 故障、配置、型号…" autocomplete="off" aria-label="站内搜索">
          <button type="button" class="search-clear" id="searchClear" style="display:none;" aria-label="清空">✕</button>
          <div class="home-search-actions">
            <button type="button" class="home-ai-btn" id="homeAiBtn">AI 问答</button>
            <button type="submit" class="home-search-btn">站内搜索</button>
          </div>
        </div>
        <div class="search-results search-results-home" id="searchResults" style="display:none;"></div>
      </form>
      <div class="home-hot-chips" id="homeHotChips">
        <span class="home-hot-label">热门搜索</span>
        ${SEARCH_HOT.zh.slice(0, 8).map((w) => `<button type="button" class="search-chip" data-q="${esc(w)}">${esc(w)}</button>`).join('')}
      </div>
    </div>
    <div class="lang-cards">
      <a class="lang-card" href="${esc(pageUrl('zh_docs', zhDoc))}"><div class="big">${esc(SECTION_META.zh_docs.label)}</div><div class="sub">${esc(SECTION_META.zh_docs.landingSub)}</div></a>
      <a class="lang-card" href="${esc(pageUrl('en_docs', enDoc))}"><div class="big">${esc(SECTION_META.en_docs.label)}</div><div class="sub">${esc(SECTION_META.en_docs.landingSub)}</div></a>
      <a class="lang-card" href="${esc(pageUrl('zh_videos', zhVid))}"><div class="big">${esc(SECTION_META.zh_videos.label)}</div><div class="sub">${esc(SECTION_META.zh_videos.landingSub)}</div></a>
      <a class="lang-card" href="${esc(pageUrl('en_videos', enVid))}"><div class="big">${esc(SECTION_META.en_videos.label)}</div><div class="sub">${esc(SECTION_META.en_videos.landingSub)}</div></a>
    </div>
    <div class="acc-note">辅助工具 · Supplementary</div>
    <a class="acc-entry" href="/products/en/">
      <span class="ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l8 4.5v9L12 20l-8-4.5v-9L12 2z"/><path d="M4 6.5l8 4.5 8-4.5"/><path d="M12 11v9"/></svg></span>
      <span class="txt">
        <span class="big">产品选型 / Products</span>
        <span class="sub">${PROD.ITEMS.length} 款主机 · 摄像头 · 配件规格与图片，含 ${PROD.KITS.length} 套整车预置配置方案，支持中英文对照与规格书下载</span>
      </span>
      <span class="arrow">→</span>
    </a>
    <div class="landing-contact">
      <span>如有建议或咨询，请联系作者：</span>
      <a href="mailto:${esc(CONTACT.email)}">✉ ${esc(CONTACT.email)}</a>
      <span class="sep">·</span>
      <a href="tel:+86${esc(CONTACT.phone)}">☎ +86 ${esc(CONTACT.phone)}</a>
    </div>
  </div>
  <div id="homePageFlag" hidden></div>

  ${renderFooter('zh')}
  <script src="/assets/js/app.js?v=13"></script>
</body>
</html>`;
  return html;
}

// ---------- 关于页 (E-E-A-T: 作者实体、内容来源、联系方式) ----------
function renderAbout() {
  const canonical = SITE_URL + '/about/';
  const title = '关于本站 / About';
  const desc = 'MDVR FAQ 是面向 MDVR / Mobile DVR（车载录像机）终端设备及监控平台的中英双语使用指南与教学视频中心，由作者 Kwin 维护。';
  const orgLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL,
    logo: SITE_URL + '/assets/og-cover.png',
    sameAs: FRIENDLY_LINKS.map((l) => l.url),
    contactPoint: {
      '@type': 'ContactPoint',
      email: CONTACT.email,
      telephone: '+86' + CONTACT.phone,
      contactType: 'customer support',
    },
  };
  const webPageLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    url: canonical,
    inLanguage: 'zh-CN',
    description: desc,
  };
  const html = `<!DOCTYPE html>
<html lang="zh-CN" data-theme="light">
<head>
  ${GA_TAG}
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#ffffff" id="themeColorMeta">
  <title>${esc(title)} - ${SITE_NAME}</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${esc(canonical)}">
  <link rel="alternate" hreflang="zh" href="${esc(canonical)}">
  <link rel="alternate" hreflang="x-default" href="${esc(canonical)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:site_name" content="${SITE_NAME}">
  <meta property="og:image" content="${SITE_URL}/assets/og-cover.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${SITE_URL}/assets/og-cover.png">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect x='3' y='4' width='18' height='14' rx='2' fill='%232563eb'/%3E%3Cline x1='3' y1='9' x2='21' y2='9' stroke='white' stroke-width='1.5'/%3E%3Cline x1='9' y1='20' x2='15' y2='20' stroke='%232563eb' stroke-width='2'/%3E%3C/svg%3E">
  <link rel="stylesheet" href="/assets/css/style.css?v=17">
  <script>try{var t=localStorage.getItem('theme');if(t)document.documentElement.setAttribute('data-theme',t);}catch(e){}</script>
  <script type="application/ld+json">${JSON.stringify(orgLd)}</script>
  <script type="application/ld+json">${JSON.stringify(webPageLd)}</script>
</head>
<body>
  <header class="header">
    <div class="header-left">
      <button class="menu-toggle" id="menuToggle" aria-label="切换菜单">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
      </button>
      <a href="/" class="logo">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="14" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="18" x2="12" y2="20"/></svg>
        <span class="logo-text">${SITE_NAME}</span>
      </a>
    </div>
    <nav class="header-nav" id="headerNav">${renderHeaderNav(null, 'zh')}</nav>
    <div class="header-right">
      <button class="theme-btn" id="themeBtn" title="切换主题">
        <svg class="icon-sun" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/></svg>
        <svg class="icon-moon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
      </button>
    </div>
  </header>

  <main class="main-content">
    <div class="content-wrapper">
      <nav class="breadcrumb" aria-label="面包屑">
        <a href="/">首页</a><span class="separator">/</span>
        <span class="current">关于本站</span>
      </nav>
      <article class="article">
        <div class="article-content">
          <h1 class="page-title">关于本站 / About</h1>
          <h2 id="h-1">站点定位</h2>
          <p>MDVR FAQ 是面向 MDVR / Mobile DVR（车载录像机）终端设备及监控平台的<strong>中英双语使用指南与教学视频中心</strong>，内容涵盖设备配置、平台注册、网络配置、录像编码、AI 主动安全、故障排查与安装演示等 350 余篇真实使用问题，并配套教学视频与逐字稿。</p>
          <p>除图文与视频外，本站还提供在线工具（扫码快速配置、配置参数生成工具）与产品选型资料（主机、摄像头、配件规格与整车配置方案）。</p>
          <h2 id="h-2">作者与联系方式</h2>
          <p>本站由 <strong>Kwin</strong> 创建并维护，长期从事车载视频监控行业。如有任何建议、勘误或产品咨询，欢迎联系：</p>
          <p>✉ 邮箱：<a href="mailto:${esc(CONTACT.email)}">${esc(CONTACT.email)}</a><br>☎ 电话：+86 ${esc(CONTACT.phone)}</p>
          <h2 id="h-3">内容来源与说明</h2>
          <p>站内文档整理自设备官方帮助文档与一线实施经验，图片与视频版权归原厂商所有，仅用于帮助客户正确使用产品；语音生成的视频文字稿可能存在识别误差，仅供参考。若内容涉及侵权请联系删除。</p>
          <h2 id="h-4">相关站点</h2>
          <ul>
            ${FRIENDLY_LINKS.map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.name)}</a></li>`).join('\n            ')}
          </ul>
        </div>
      </article>
    </div>
  </main>

  ${renderFooter('zh')}

  <button class="back-to-top" id="backToTop" title="回到顶部">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
  </button>

  <script src="/assets/js/app.js?v=13"></script>
</body>
</html>`;
  return html;
}

// ---------- 404 页（完整站点壳：导航 + 侧栏搜索，便于访客回流） ----------
function render404() {
  const html = `<!DOCTYPE html>
<html lang="zh-CN" data-theme="light">
<head>
  ${GA_TAG}
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="robots" content="noindex">
  <meta name="theme-color" content="#ffffff" id="themeColorMeta">
  <title>页面不存在 - ${SITE_NAME}</title>
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect x='3' y='4' width='18' height='14' rx='2' fill='%232563eb'/%3E%3Cline x1='3' y1='9' x2='21' y2='9' stroke='white' stroke-width='1.5'/%3E%3Cline x1='9' y1='20' x2='15' y2='20' stroke='%232563eb' stroke-width='2'/%3E%3C/svg%3E">
  <link rel="stylesheet" href="/assets/css/style.css?v=17">
  <script>try{var t=localStorage.getItem('theme');if(t)document.documentElement.setAttribute('data-theme',t);}catch(e){}</script>
</head>
<body>
  <header class="header">
    <div class="header-left">
      <button class="menu-toggle" id="menuToggle" aria-label="切换菜单">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
      </button>
      <a href="/" class="logo">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="14" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="18" x2="12" y2="20"/></svg>
        <span class="logo-text">${SITE_NAME}</span>
      </a>
    </div>
    <nav class="header-nav" id="headerNav">${renderHeaderNav(null, 'zh')}</nav>
    <div class="header-right">
      <button class="theme-btn" id="themeBtn" title="切换主题">
        <svg class="icon-sun" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/></svg>
        <svg class="icon-moon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
      </button>
      <button class="search-toggle" id="searchToggle" aria-label="搜索文档" title="搜索文档">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      </button>
    </div>
  </header>

  <aside class="sidebar" id="sidebar">
    <div class="search-box">
      <svg class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input type="text" id="searchInput" placeholder="搜索文档..." autocomplete="off">
      <button class="search-clear" id="searchClear" style="display:none;">✕</button>
    </div>
    <div class="search-results" id="searchResults" style="display:none;"></div>
    ${renderSidebar('zh_docs', '', 'zh')}
  </aside>

  <div class="sidebar-overlay" id="sidebarOverlay"></div>

  <main class="main-content">
    <div class="content-wrapper" style="text-align:center;padding-top:80px;">
      <h1 style="font-size:72px;margin-bottom:8px;">404</h1>
      <p style="font-size:17px;color:var(--color-text-secondary);margin-bottom:8px;">页面不存在或已迁移。</p>
      <p style="margin-bottom:24px;">可以用左侧搜索找内容，或 <a href="/">返回首页</a>。</p>
      <p style="margin-bottom:32px;"><a class="pd-inline" href="/zh/docs/62/">中文使用指南</a> · <a class="pd-inline" href="/en/docs/64/">English Guide</a> · <a class="pd-inline" href="/products/en/">产品选型 / Products</a></p>
    </div>
  </main>

  ${renderFooter('zh')}

  <button class="back-to-top" id="backToTop" title="回到顶部">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
  </button>

  <script src="/assets/js/app.js?v=13"></script>
</body>
</html>`;
  return html;
}

// ---------- 写入文件 ----------
function writeFile(rel, content) {
  const fp = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  fs.writeFileSync(fp, content, 'utf8');
}

let count = 0;
for (const id in pages) {
  const p = pages[id];
  const url = pageUrl(p.section, p.id);
  writeFile(url + 'index.html', renderPage(p));
  count++;
}

// 主题聚合页（8 主题 × 中英）
let topicCount = 0;
for (const t of TOPICS) {
  for (const lang of ['zh', 'en']) {
    writeFile(lang + '/topics/' + t.slug + '/index.html', renderTopic(t, lang));
    topicCount++;
  }
}
console.log(`✅ 文档主题: ${topicCount} 个聚合页 -> dist/{zh,en}/topics/`);

// 指南栏目（索引 + 已发布文章）
writeFile('guides/index.html', renderGuideIndex('zh'));
writeFile('guides/en/index.html', renderGuideIndex('en'));
let guideCount = 2;
for (const g of GUIDE_LIST) {
  if (g.draft) continue;
  writeFile('guides/' + g.slug + '/index.html', renderGuide(g, 'zh'));
  writeFile('guides/en/' + g.slug + '/index.html', renderGuide(g, 'en'));
  guideCount += 2;
}
console.log(`✅ 实战指南: ${guideCount} 个页面 -> dist/guides/`);

// 场景配置模板
writeFile('templates/index.html', renderTemplateIndex('zh'));
writeFile('templates/en/index.html', renderTemplateIndex('en'));
let tplCount = 2;
for (const t of TEMPLATE_LIST) {
  writeFile('templates/' + t.slug + '/index.html', renderTemplate(t, 'zh'));
  writeFile('templates/en/' + t.slug + '/index.html', renderTemplate(t, 'en'));
  tplCount += 2;
}
console.log(`✅ 场景模板: ${tplCount} 个页面 -> dist/templates/`);

// 软件下载
writeFile('downloads/index.html', renderDownloadIndex('zh'));
writeFile('downloads/en/index.html', renderDownloadIndex('en'));
let dlCount = 2;
for (const t of DOWNLOAD_LIST) {
  writeFile('downloads/' + t.slug + '/index.html', renderDownload(t, 'zh'));
  writeFile('downloads/en/' + t.slug + '/index.html', renderDownload(t, 'en'));
  dlCount += 2;
}
console.log(`✅ 软件下载: ${dlCount} 个页面 -> dist/downloads/`);

// ---------- 产品选型板块 (Products) ----------
// 清理旧 /accessories 产物（已由 _redirects 永久 301 到 /products）
for (const d of ['accessories', path.join('assets', 'accessories-media')]) {
  const dp = path.join(DIST, d);
  if (fs.existsSync(dp)) { try { fs.rmSync(dp, { recursive: true, force: true }); } catch (e) {} }
}

// 清理 dist 内的本地视频副本：所有视频页统一从 media.mdvrfaq.com 取流，
// dist 副本零引用；且 Cloudflare Pages 单文件上限 25 MiB（多数 mp4 超过），
// 保留会直接导致 wrangler pages deploy 失败。源文件仍在 assets/videos/。
const vidDist = path.join(DIST, 'assets', 'videos');
if (fs.existsSync(vidDist)) { try { fs.rmSync(vidDist, { recursive: true, force: true }); } catch (e) {} }

// 301 跳转页（/products/ -> /products/en/，英文优先）
function redirectHtml(to) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<meta http-equiv="refresh" content="0;url=${esc(to)}">
<link rel="canonical" href="${esc(SITE_URL + to)}">
<link rel="alternate" hreflang="x-default" href="${esc(SITE_URL + to)}">
<title>Redirecting…</title></head>
<body><p>Redirecting to <a href="${esc(to)}">${esc(to)}</a>…</p>
<script>location.href=${JSON.stringify(to)}</script></body></html>`;
}

let prodCount = 0;
// /products/ -> 英文落地页（英文优先，301 跳转）
writeFile('products/index.html', redirectHtml('/products/en/')); prodCount++;
writeFile('products/en/index.html', PROD.renderLanding('en')); prodCount++;
writeFile('products/zh/index.html', PROD.renderLanding('zh')); prodCount++;
// 按品类分页（避免同类产品堆在一页）
for (const lang of ['en', 'zh']) for (const ty of ['host', 'camera', 'accessory']) {
  writeFile('products/' + lang + '/' + ty + '/index.html', PROD.renderCatalog(lang, ty)); prodCount++;
}
for (const it of PROD.ITEMS) { writeFile('products/item/' + it.id + '/index.html', PROD.renderItem(it)); prodCount++; }
for (const b of PROD.KITS) { writeFile('products/bundle/' + b.id + '/index.html', PROD.renderBundle(b)); prodCount++; }

// 仅拷贝被引用的媒体到 dist/assets/products-media/（跳过未变化文件以加速重建）
let copyN = 0, copySkip = 0, copyBytes = 0;
for (const rel of PROD.COPY) {
  const src = path.join(PROD.MEDIA, rel);
  const dst = path.join(DIST, 'assets', 'products-media', rel);
  if (!fs.existsSync(src)) continue;
  try {
    const sStat = fs.statSync(src);
    if (fs.existsSync(dst)) {
      const dStat = fs.statSync(dst);
      if (dStat.size === sStat.size && dStat.mtimeMs >= sStat.mtimeMs) { copySkip++; continue; }
    }
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
    copyN++; copyBytes += sStat.size;
  } catch (e) {}
}
console.log(`✅ 产品选型: ${prodCount} 个页面 -> dist/products/ ; 拷贝媒体 ${copyN} 个 (跳过 ${copySkip}), ${(copyBytes / 1048576).toFixed(1)} MB`);

// 落地页
writeFile('index.html', renderLanding());

// 404（完整站点壳）与关于页
writeFile('404.html', render404());
writeFile('about/index.html', renderAbout());

// lastmod 取数据源文件真实修改时间（而非构建日期），为 Google 提供可信的更新信号
const DATA_DIR = path.join(ROOT, 'data');
const SEC_DATA_DIR = { zh_docs: 'zh_docs', en_docs: 'en_docs', zh_videos: 'zh_videos', en_videos: 'en_videos' };
function pageLastmod(p) {
  const dir = SEC_DATA_DIR[p.section];
  if (!dir) return BUILD_DATE;
  const fp = path.join(DATA_DIR, dir, 'page_' + p.id + '.json');
  try { return fs.statSync(fp).mtime.toISOString().slice(0, 10); } catch (e) { return BUILD_DATE; }
}

// sitemap.xml（含 image 扩展：每页内容图片，利于图片搜索收录）
const urls = [];
urls.push({ loc: SITE_URL + '/', pri: '0.6', freq: 'weekly' });
for (const id in pages) {
  const p = pages[id];
  const isVideo = p.section.endsWith('videos');
  const abs = pageAbsUrl(p.section, p.id);
  urls.push({
    loc: abs,
    pri: isVideo ? '0.6' : '0.8',
    freq: 'weekly',
    lastmod: pageLastmod(p),
    images: PAGE_IMAGES[abs] || [],
  });
}
// 关于页
urls.push({ loc: SITE_URL + '/about/', pri: '0.4', freq: 'monthly' });
// 产品选型（英文优先）
urls.push({ loc: SITE_URL + '/products/', pri: '0.6', freq: 'weekly' });
urls.push({ loc: SITE_URL + '/products/en/', pri: '0.7', freq: 'weekly' });
urls.push({ loc: SITE_URL + '/products/zh/', pri: '0.7', freq: 'weekly' });
for (const lang of ['en', 'zh']) for (const ty of ['host', 'camera', 'accessory']) {
  urls.push({ loc: SITE_URL + `/products/${lang}/${ty}/`, pri: '0.6', freq: 'weekly' });
}
for (const it of PROD.ITEMS) urls.push({ loc: SITE_URL + '/products/item/' + it.id + '/', pri: '0.5', freq: 'weekly' });
for (const b of PROD.KITS) urls.push({ loc: SITE_URL + '/products/bundle/' + b.id + '/', pri: '0.5', freq: 'weekly' });
// 在线工具（静态页，由 assets/ext-tools/ 同步）
urls.push({ loc: SITE_URL + '/tools/', pri: '0.7', freq: 'monthly' });
urls.push({ loc: SITE_URL + '/tools/en/', pri: '0.6', freq: 'monthly' });

// 文档主题聚合页
for (const t of TOPICS) {
  urls.push({ loc: SITE_URL + '/zh/topics/' + t.slug + '/', pri: '0.7', freq: 'weekly' });
  urls.push({ loc: SITE_URL + '/en/topics/' + t.slug + '/', pri: '0.7', freq: 'weekly' });
}

// 指南栏目
urls.push({ loc: SITE_URL + '/guides/', pri: '0.7', freq: 'weekly' });
urls.push({ loc: SITE_URL + '/guides/en/', pri: '0.7', freq: 'weekly' });
for (const g of GUIDE_LIST) {
  if (g.draft) continue;
  urls.push({ loc: SITE_URL + '/guides/' + g.slug + '/', pri: '0.7', freq: 'monthly' });
  urls.push({ loc: SITE_URL + '/guides/en/' + g.slug + '/', pri: '0.7', freq: 'monthly' });
}

// 场景配置模板
urls.push({ loc: SITE_URL + '/templates/', pri: '0.7', freq: 'monthly' });
urls.push({ loc: SITE_URL + '/templates/en/', pri: '0.7', freq: 'monthly' });
for (const t of TEMPLATE_LIST) {
  urls.push({ loc: SITE_URL + '/templates/' + t.slug + '/', pri: '0.7', freq: 'monthly' });
  urls.push({ loc: SITE_URL + '/templates/en/' + t.slug + '/', pri: '0.7', freq: 'monthly' });
}

// 软件下载
urls.push({ loc: SITE_URL + '/downloads/', pri: '0.7', freq: 'monthly' });
urls.push({ loc: SITE_URL + '/downloads/en/', pri: '0.7', freq: 'monthly' });
for (const t of DOWNLOAD_LIST) {
  urls.push({ loc: SITE_URL + '/downloads/' + t.slug + '/', pri: '0.7', freq: 'monthly' });
  urls.push({ loc: SITE_URL + '/downloads/en/' + t.slug + '/', pri: '0.7', freq: 'monthly' });
}
urls.push({ loc: SITE_URL + '/tools/config-gen/', pri: '0.7', freq: 'monthly' });
urls.push({ loc: SITE_URL + '/tools/config-gen/en/', pri: '0.6', freq: 'monthly' });
urls.push({ loc: SITE_URL + '/tools/config-gen/en/reference/', pri: '0.5', freq: 'monthly' });
let sm = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n' +
  '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n';
for (const u of urls) {
  const imgXml = (u.images || [])
    .map((iu) => `<image:image><image:loc>${esc(iu)}</image:loc></image:image>`)
    .join('');
  sm += `  <url><loc>${esc(u.loc)}</loc><lastmod>${esc(u.lastmod || BUILD_DATE)}</lastmod><changefreq>${u.freq}</changefreq><priority>${u.pri}</priority>${imgXml}</url>\n`;
}
sm += '</urlset>';
writeFile('sitemap.xml', sm);

// 独立搜索页：/search/ 与 /search/en/（noindex，复用 app.js 搜索逻辑，承载全部结果）
function renderSearchPage(lang) {
  const isZh = lang === 'zh';
  const path = isZh ? '/search/' : '/search/en/';
  const canonical = SITE_URL + path;
  const title = isZh ? '站内搜索' : 'Site Search';
  const desc = isZh ? '搜索 MDVR FAQ 的文档、视频、实战指南、场景模板、软件下载与产品型号。' : 'Search MDVR FAQ docs, videos, guides, scenario templates, downloads and product models.';
  return `<!DOCTYPE html>
<html lang="${isZh ? 'zh-CN' : 'en'}" data-theme="light">
<head>
  ${GA_TAG}
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#ffffff" id="themeColorMeta">
  <title>${title} - ${SITE_NAME}</title>
  <meta name="description" content="${desc}">
  <meta name="robots" content="noindex,follow">
  <link rel="canonical" href="${canonical}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${title} - ${SITE_NAME}">
  <meta property="og:description" content="${desc}">
  <meta property="og:url" content="${canonical}">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect x='3' y='4' width='18' height='14' rx='2' fill='%232563eb'/%3E%3Cline x1='3' y1='9' x2='21' y2='9' stroke='white' stroke-width='1.5'/%3E%3Cline x1='9' y1='20' x2='15' y2='20' stroke='%232563eb' stroke-width='2'/%3E%3C/svg%3E">
  <link rel="stylesheet" href="/assets/css/style.css?v=17">
  <script>try{var th=localStorage.getItem('theme');if(th)document.documentElement.setAttribute('data-theme',th);}catch(e){}</script>
</head>
<body class="search-page">
  <header class="header">
    <div class="header-left">
      <a href="/" class="logo">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="14" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="18" x2="12" y2="20"/></svg>
        <span class="logo-text">${SITE_NAME}</span>
      </a>
    </div>
    <div class="header-right">
      <a class="lang-btn" href="${isZh ? '/search/en/' : '/search/'}" title="switch language">${isZh ? 'EN' : '中文'}</a>
      <button class="theme-btn" id="themeBtn" title="theme">
        <svg class="icon-sun" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
        <svg class="icon-moon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
      </button>
    </div>
  </header>
  <main class="main-content">
    <div class="search-page-wrap">
      <h1 class="search-page-title">${isZh ? '站内搜索' : 'Site Search'}</h1>
      <p class="search-page-sub">${isZh ? '搜索文档、视频、实战指南、场景模板、软件下载与产品型号；支持多词、同义词、按类型筛选、相近词建议与键盘上下选择。' : 'Search docs, videos, guides, templates, downloads and product models — with multi-word, synonyms, type filters, close-match suggestions and keyboard navigation.'}</p>
      <div class="search-box search-box-page">
        <svg class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input type="text" id="searchInput" placeholder="${isZh ? '输入关键词，如：不录像、ADAS、升级固件…' : 'Type keywords, e.g. not recording, ADAS, firmware…'}" autocomplete="off" aria-label="${isZh ? '站内搜索' : 'Site search'}">
        <button type="button" class="search-clear" id="searchClear" style="display:none;" aria-label="${isZh ? '清空' : 'Clear'}">✕</button>
      </div>
      <div class="search-results search-results-page" id="searchResults"></div>
      <div id="searchPageFlag" hidden></div>
      <p class="search-page-tip">${isZh ? '搜索范围：中文/英文文档、教学视频、实战指南、场景模板、软件下载、产品选型与在线工具。' : 'Scope: documentation, tutorial videos, guides, scenario templates, downloads, product selection and online tools.'}</p>
    </div>
  </main>
  <script src="/assets/js/app.js?v=13"></script>
</body>
</html>`;
}

// 站内搜索精简索引（按板块拆分 + 构建期剥离 Markdown/URL，替代原 900KB content.json 全量拉取）
function searchStrip(s) {
  return String(s || '')
    .replace(/<video\b[^>]*>[\s\S]*?<\/video>/gi, ' ')
    .replace(/<video\b[^>]*>/gi, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[TOC\]/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[#*`>_~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const SEARCH_SECTIONS = ['zh_docs', 'en_docs', 'zh_videos', 'en_videos'];
let searchTotal = 0;
for (const s of SEARCH_SECTIONS) {
  const items = [];
  for (const id in pages) {
    const p = pages[id];
    if (p.section !== s) continue;
    items.push({
      id: p.id,
      section: p.section,
      title: p.title,
      cat: p.cat_name || '',
      text: searchStrip(p.content).slice(0, 20000),
    });
  }
  items.sort((a, b) => (orderIndex[s][String(a.id)] || 0) - (orderIndex[s][String(b.id)] || 0));
  writeFile('search/' + s + '.json', JSON.stringify(items));
  searchTotal += items.length;
}
console.log(`   搜索索引: ${searchTotal} 条 -> dist/search/ (按板块拆分)`);

// 搜索快捷入口：空输入时的热门词 + 最近更新（给新页导流）
const searchRecent = SEARCH_RECENT_IDS.map((id) => pages[id]).filter(Boolean).map((p) => ({
  title: p.title,
  href: pageUrl(p.section, p.id),
  lang: SECTION_META[p.section].lang,
}));
writeFile('search/quick.json', JSON.stringify({ hot: SEARCH_HOT, recent: searchRecent }));

// AI 快速答案（P2 静态版）：步骤逐字取自实战指南 tldr，链接全部指向构建期核实过的站内文档，零外部依赖、零幻觉
const QA_DOC_PAIRS = {
  firmware: ['153', '155'], firmwareDl: ['65', '76'], noPicture: ['296', '297'],
  sdHdd: ['292', '294'], gpsFix: ['293', '295'], standby: ['711', '712'],
  port: ['351', '689'], register: ['109', '129'], adas: ['681', '682'],
  qr: ['674', '675'], net4g: ['195', '199'], time: ['183', '186'], recMode: ['203', '206'],
  wifiFail: ['98', '99'], wifiOther: ['364', '667'], wifiCfg: ['197', '201'],
  playback: ['221', '223'], player: ['161', '162'], power: ['172', '181'],
  serialBox: ['256', '258'], serial232: ['270', '271'],
  ioIn: ['225', '228'], ioLink: ['226', '229'], bsdCalib: ['93', '94'],
  temp: ['243', '244'], pttRemote: ['328', '329'], pttLocal: ['141', '142']
};
function qaLink(key) {
  const p = QA_DOC_PAIRS[key];
  if (!p) return null;
  const zhp = pages[p[0]], enp = pages[p[1]];
  if (!zhp || !enp) return null;
  return {
    zhTitle: zhp.title, enTitle: enp.title,
    zhHref: pageUrl(zhp.section, zhp.id), enHref: pageUrl(enp.section, enp.id)
  };
}
const QA_GUIDE_KEYS = {
  'mdvr-not-recording': ['不录像', '没录像', '无录像', '录像丢失', '无法录像', 'not recording', 'no recording', 'missing footage'],
  'mdvr-offline': ['无法上线', '不上线', '掉线', '离线', '无法连接', '不在线', 'offline', 'not online', 'disconnect', 'cannot connect'],
  'mdvr-gps-drift': ['gps漂移', '定位不准', '定位偏移', '不定位', '无定位', 'gps drift', 'inaccurate positioning', 'no gps'],
  'mdvr-config-workflow': ['扫码配置', '扫码', '二维码', 'qr code', '配置流程', '参数生成', '快速上线', 'how to configure'],
  'mdvr-selection': ['怎么选', '选哪款', '4路还是8路', '选型', '4-channel vs 8-channel', 'how to choose']
};
const QA_GUIDE_LINKS = {
  'mdvr-not-recording': ['recMode', 'sdHdd'],
  'mdvr-offline': ['register', 'net4g', 'port'],
  'mdvr-gps-drift': ['gpsFix'],
  'mdvr-config-workflow': ['qr', 'register'],
  'mdvr-selection': ['adas']
};
const aiQuickItems = [];
for (const g of GUIDE_LIST) {
  if (g.draft || !QA_GUIDE_KEYS[g.slug]) continue;
  aiQuickItems.push({
    id: g.slug, keys: QA_GUIDE_KEYS[g.slug],
    title_zh: g.zh.title, title_en: g.en.title,
    steps_zh: g.zh.tldr || [], steps_en: g.en.tldr || [],
    guide: { zhTitle: g.zh.title, enTitle: g.en.title, zhHref: `/guides/${g.slug}/`, enHref: `/guides/en/${g.slug}/` },
    links: (QA_GUIDE_LINKS[g.slug] || []).map(qaLink).filter(Boolean)
  });
}
const QA_EXTRA = [
  { id: 'firmware', keys: ['固件升级', '升级固件', '刷固件', 'firmware upgrade', 'upgrade firmware'], title_zh: '固件升级方式', title_en: 'Firmware upgrade methods', linkKeys: ['firmware', 'firmwareDl'] },
  { id: 'no-picture', keys: ['无画面', '黑屏', '通道无画面', 'no picture', 'blank screen'], title_zh: '通道无画面排查', title_en: 'No picture on a channel', linkKeys: ['noPicture', 'recMode'] },
  { id: 'storage', keys: ['不识别sd卡', '不识别硬盘', 'sd卡', '硬盘', '存储卡', 'sd card', 'hard disk'], title_zh: 'SD 卡 / 硬盘识别与录像存储', title_en: 'SD card / hard disk recognition', linkKeys: ['sdHdd', 'recMode'] },
  { id: 'gps-no-fix', keys: ['gps不定位', 'gps天线', 'gps antenna', 'no gps'], title_zh: 'GPS 不定位排查', title_en: 'GPS not locating', linkKeys: ['gpsFix'] },
  { id: 'standby', keys: ['低功耗', '待机', '唤醒', 'standby', 'wake-up', 'low power'], title_zh: '低功耗待机唤醒配置', title_en: 'Low-power standby wake-up', linkKeys: ['standby'] },
  { id: 'server-port', keys: ['服务器端口', '端口配置', 'server port', 'port'], title_zh: '服务端端口配置', title_en: 'Server port configuration', linkKeys: ['port'] },
  { id: 'platform-register', keys: ['平台注册', '注册平台', '无法注册', 'platform registration'], title_zh: '平台注册配置', title_en: 'Platform registration', linkKeys: ['register', 'port'] },
  { id: 'adas-auth', keys: ['adas', 'dsm', 'bsd', '主动安全', '授权'], title_zh: 'ADAS / DSM / BSD 授权与安装', title_en: 'ADAS / DSM / BSD authorization', linkKeys: ['adas'] },
  { id: 'network-4g', keys: ['4g', '5g', 'sim卡', 'apn', '网络配置'], title_zh: '4G / 5G 网络配置', title_en: '4G / 5G network configuration', linkKeys: ['net4g'] },
  { id: 'time-sync', keys: ['校时', '时区', '时间不对', 'time zone', 'automatic time'], title_zh: '时间、时区与自动校时', title_en: 'Time, time zone and auto sync', linkKeys: ['time'] },
  { id: 'wifi', keys: ['wifi连不上', '连不上wifi', 'wifi无法连接', '无线连接', 'wifi', 'wi-fi', 'unable to connect wifi'], title_zh: 'WiFi 无法连接排查', title_en: 'WiFi connection troubleshooting', linkKeys: ['wifiFail', 'wifiOther', 'wifiCfg'] },
  { id: 'playback', keys: ['录像回放', '回放', '下载录像', '查看录像', 'video playback', 'playback'], title_zh: '录像回放与播放器', title_en: 'Video playback and player', linkKeys: ['playback', 'player'] },
  { id: 'power', keys: ['电源线', '接线', '供电', '反复重启', '重启', 'power cord', 'power supply', 'reboot'], title_zh: '电源接线与供电', title_en: 'Power cord installation', linkKeys: ['power'] },
  { id: 'serial', keys: ['串口', '232', '485', 'rs232', 'rs485', 'serial port'], title_zh: '串口扩展盒与 232 透传', title_en: 'Serial port box and 232 transparent transmission', linkKeys: ['serialBox', 'serial232'] },
  { id: 'io-alarm', keys: ['io报警', '报警输入', '报警联动', 'alarm input', 'io alarm'], title_zh: 'IO 报警输入与联动', title_en: 'IO alarm input and linkage', linkKeys: ['ioIn', 'ioLink'] },
  { id: 'bsd-calib', keys: ['bsd标定', '盲区标定', '画不规则线条', 'bsd calibration'], title_zh: 'BSD 盲区标定说明', title_en: 'AI BSD calibration instructions', linkKeys: ['bsdCalib'] },
  { id: 'temperature', keys: ['温度传感器', '冷链', '温度', 'temperature sensor', 'cold chain'], title_zh: '温度传感器配置', title_en: 'Temperature sensor configuration', linkKeys: ['temp'] },
  { id: 'ptt', keys: ['对讲', 'ptt', 'intercom'], title_zh: 'PTT 对讲注册配置', title_en: 'PTT intercom registration', linkKeys: ['pttRemote', 'pttLocal'] }
];
for (const e of QA_EXTRA) {
  const links = e.linkKeys.map(qaLink).filter(Boolean);
  if (!links.length) continue;
  aiQuickItems.push({
    id: e.id, keys: e.keys, title_zh: e.title_zh, title_en: e.title_en,
    steps_zh: [], steps_en: [], links
  });
}
writeFile('ai/quick-answers.json', JSON.stringify({ version: 1, items: aiQuickItems }));
console.log(`   AI 快速答案: ${aiQuickItems.length} 条 -> dist/ai/quick-answers.json`);

// 扩展搜索索引：实战指南 / 场景模板 / 软件下载（不在 4 个文档索引内的板块，带 path 直接定位）
const extraItems = [];
const pushExtra = (section, id, title, cat, text, path) => extraItems.push({
  id, section, title, cat, path, text: searchStrip(text).slice(0, 12000),
});
for (const g of GUIDE_LIST) {
  if (g.draft) continue;
  for (const lang of ['zh', 'en']) {
    const d = g[lang];
    pushExtra(lang === 'zh' ? 'guides' : 'guides_en', g.slug, d.title, lang === 'zh' ? '实战指南' : 'Guide',
      [d.desc, d.intro || '', (d.tldr || []).join(' '), d.body || ''].join(' '),
      lang === 'zh' ? `/guides/${g.slug}/` : `/guides/en/${g.slug}/`);
  }
}
for (const t of TEMPLATE_LIST) {
  for (const lang of ['zh', 'en']) {
    const d = t[lang];
    pushExtra(lang === 'zh' ? 'templates' : 'templates_en', t.slug, d.title, lang === 'zh' ? '场景模板' : 'Template',
      [d.desc, d.intro || '', (d.params || []).map((p) => p.join(' ')).join(' '), (d.extras || []).join(' '), (d.steps || []).join(' ')].join(' '),
      lang === 'zh' ? `/templates/${t.slug}/` : `/templates/en/${t.slug}/`);
  }
}
for (const t of DOWNLOAD_LIST) {
  for (const lang of ['zh', 'en']) {
    const d = t[lang];
    pushExtra(lang === 'zh' ? 'downloads' : 'downloads_en', t.slug, d.name, lang === 'zh' ? '软件下载' : 'Download',
      [d.tagline, d.desc, d.intro || '', (d.features || []).join(' '), (d.steps || []).join(' '), (d.notes || []).join(' ')].join(' '),
      lang === 'zh' ? `/downloads/${t.slug}/` : `/downloads/en/${t.slug}/`);
  }
}
// 产品选型（按型号/名称可搜，标注为产品页）
for (const it of PROD.ITEMS) {
  const isEn = it.lang === 'en';
  const typeName = it.type === 'host' ? (isEn ? 'Host' : '主机') : it.type === 'camera' ? (isEn ? 'Camera' : '摄像头') : (isEn ? 'Accessory' : '配件');
  const model = it.modelCode || it.model || '';
  pushExtra(isEn ? 'products_en' : 'products', it.id,
    (it.name || '') + (model ? ' ' + model : ''),
    isEn ? typeName + ' product' : typeName + '产品',
    [it.summary || '', (it.keySpecs || []).map((p) => (p.k || '') + ' ' + (p.v || '')).join(' '), it.line || ''].join(' '),
    `/products/item/${it.id}/`);
}
for (const b of PROD.KITS) {
  const isEn = b.lang === 'en';
  pushExtra(isEn ? 'products_en' : 'products', b.id,
    isEn ? (b.nameEn || b.name || '') : (b.name || ''),
    isEn ? 'Configuration kit' : '配置方案',
    [b.name || '', b.nameEn || '', b.summary || '', b.summaryEn || '', (b.highlights || []).join(' ')].join(' '),
    `/products/bundle/${b.id}/`);
}

// 在线工具（静态页，手动登记）
for (const [section, id, title, cat, text, path] of [
  ['tools', 'tools-index', '在线工具汇总', '在线工具', '扫码快速配置 配置参数生成工具 二维码 反解析 配置模板 软件下载 工具', '/tools/'],
  ['tools', 'qrconfig-zh', '扫码快速配置（手机）', '在线工具', '手机填写常用参数生成二维码 设备摄像头扫码导入 扫码快速上线配置 qrcfg.txt 二维码', '/tools/qrconfig-zh.html'],
  ['tools', 'config-gen-zh', '配置参数生成工具（网页版）', '在线工具', '按模块填写参数 实时预览 在线命令 config.xml 配置二维码 导出 反解析 9 大模块 45 页 527 控件', '/tools/config-gen/'],
  ['tools_en', 'tools-index-en', 'Online Tools', 'Tools', 'QR quick config config generator QR code XML reference tools downloads templates', '/tools/en/'],
  ['tools_en', 'qrconfig-en', 'QR Quick Configuration (mobile)', 'Tools', 'enter parameters on phone generate QR code scan with device camera quick go-live qrcfg.txt', '/tools/qrconfig-en.html'],
  ['tools_en', 'config-gen-en', 'Config Generator (web)', 'Tools', 'edit parameters by module live preview command config.xml QR code export reverse parse 9 modules 45 pages 527 controls', '/tools/config-gen/en/'],
  ['tools_en', 'config-gen-reference', 'Module and XML Tag Reference', 'Tools', 'config generator reference modules XML tags fields ucFD strFD mapping', '/tools/config-gen/en/reference/'],
]) pushExtra(section, id, title, cat, text, path);

// 文档主题 hub
for (const t of TOPICS) {
  pushExtra('topics', t.slug, t.zh, '文档主题', t.zhDesc, `/zh/topics/${t.slug}/`);
  pushExtra('topics_en', t.slug, t.en, 'Topic', t.enDesc, `/en/topics/${t.slug}/`);
}

writeFile('search/extra.json', JSON.stringify(extraItems));
console.log(`   扩展索引: ${extraItems.length} 条（指南/模板/下载/产品/工具/主题） -> dist/search/extra.json`);

// 独立搜索页（noindex）
writeFile('search/index.html', renderSearchPage('zh'));
writeFile('search/en/index.html', renderSearchPage('en'));
console.log('   搜索页: /search/ 与 /search/en/ -> dist/search/');

// video-sitemap.xml（Google 视频搜索专用；含缩略图地址）
let vsm = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n' +
  '        xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n';
for (const id in pages) {
  const p = pages[id];
  if (!p.section.endsWith('videos')) continue;
  const vm = (p.content || '').match(/<video\b[^>]*src=["']([^"']+)["']/i);
  if (!vm) continue;
  const src = vm[1];
  const hash = path.basename(src).replace(/\.mp4$/i, '');
  const contentUrl = src.startsWith('http') ? src : (VIDEO_BASE + '/' + src.replace(/^assets\/videos\//, ''));
  const thumbUrl = SITE_URL + '/assets/video-thumbs/' + hash + '.jpg';
  vsm += '  <url>\n';
  vsm += `    <loc>${esc(pageAbsUrl(p.section, p.id))}</loc>\n`;
  vsm += '    <video:video>\n';
  vsm += `      <video:thumbnail_loc>${esc(thumbUrl)}</video:thumbnail_loc>\n`;
  vsm += `      <video:title>${esc(p.title)}</video:title>\n`;
  vsm += `      <video:description>${esc(videoDesc(p))}</video:description>\n`;
  vsm += `      <video:content_loc>${esc(contentUrl)}</video:content_loc>\n`;
  vsm += `      <video:publication_date>${esc(BUILD_DATE)}</video:publication_date>\n`;
  vsm += '      <video:family_friendly>yes</video:family_friendly>\n';
  vsm += '    </video:video>\n';
  vsm += '  </url>\n';
}
vsm += '</urlset>';
writeFile('video-sitemap.xml', vsm);

// 复制视频缩略图到 dist（供线上 https://mdvrfaq.com/assets/video-thumbs/ 访问）
const VTHUMB_SRC = path.join(ROOT, 'assets', 'video-thumbs');
const VTHUMB_DST = path.join(DIST, 'assets', 'video-thumbs');
if (fs.existsSync(VTHUMB_SRC)) {
  fs.mkdirSync(VTHUMB_DST, { recursive: true });
  let copied = 0;
  for (const f of fs.readdirSync(VTHUMB_SRC)) {
    if (f.toLowerCase().endsWith('.jpg')) {
      fs.copyFileSync(path.join(VTHUMB_SRC, f), path.join(VTHUMB_DST, f));
      copied++;
    }
  }
  console.log(`   视频缩略图已拷贝 ${copied} 张 -> dist/assets/video-thumbs/`);
}

// 静态前端资源（CSS / JS）以仓库内 assets/ 为源码真相，构建时覆盖到 dist
// （此前 style.css / app.js 只存在于 dist，未纳入版本管理，dist 重建即整站丢样式）
for (const rel of ['css', 'js', 'templates', 'downloads']) {
  const src = path.join(ROOT, 'assets', rel);
  const dst = path.join(DIST, 'assets', rel);
  if (!fs.existsSync(src)) continue;
  const walk = (from, to) => {
    fs.mkdirSync(to, { recursive: true });
    for (const f of fs.readdirSync(from, { withFileTypes: true })) {
      const s = path.join(from, f.name), d = path.join(to, f.name);
      if (f.isDirectory()) walk(s, d); else fs.copyFileSync(s, d);
    }
  };
  walk(src, dst);
  console.log(`   assets/${rel}/ 已同步到 dist/assets/${rel}/`);
}

// OG 封面图（源码真相在仓库 assets/og-cover.png）
const OGSRC = path.join(ROOT, 'assets', 'og-cover.png');
if (fs.existsSync(OGSRC)) {
  fs.copyFileSync(OGSRC, path.join(DIST, 'assets', 'og-cover.png'));
  console.log('   og-cover.png 已同步 -> dist/assets/');
}

// 外部工具页（如扫码上线配置 qrconfig）本地托管：assets/ext-tools/ -> dist/tools/
const EXT_SRC = path.join(ROOT, 'assets', 'ext-tools');
const EXT_DST = path.join(DIST, 'tools');
if (fs.existsSync(EXT_SRC)) {
  const walk = (from, to) => {
    fs.mkdirSync(to, { recursive: true });
    for (const f of fs.readdirSync(from, { withFileTypes: true })) {
      const s = path.join(from, f.name), d = path.join(to, f.name);
      if (f.isDirectory()) walk(s, d); else fs.copyFileSync(s, d);
    }
  };
  walk(EXT_SRC, EXT_DST);
  console.log(`   外部工具页已同步 -> dist/tools/`);
}

// robots.txt
const robots = `User-agent: *
Allow: /
Allow: /llms.txt

# AI / LLM crawlers - 明确允许以提升 GEO 可见性
User-agent: GPTBot
Allow: /
User-agent: ChatGPT-User
Allow: /
User-agent: Google-Extended
Allow: /
User-agent: ClaudeBot
Allow: /
User-agent: PerplexityBot
Allow: /
User-agent: Bytespider
Allow: /
User-agent: AI2Bot
Allow: /
User-agent: Omgilibot
Allow: /
User-agent: Diffbot
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
Sitemap: ${SITE_URL}/video-sitemap.xml
`;
writeFile('robots.txt', robots);

// llms.txt (GEO)
let llm = `# ${SITE_NAME}\n\n`;
llm += `> 面向 MDVR / Mobile DVR（车载录像机）终端设备及监控平台的使用指南与教学视频中心，涵盖设备配置、平台操作、故障排查、安装演示等常见问题解答。\n\n`;
llm += `## Contact\n`;
llm += `- 作者 (Author): ${CONTACT.author}\n`;
llm += `- 邮箱 (Email): ${CONTACT.email}\n`;
llm += `- 电话 (Phone): +86 ${CONTACT.phone}\n`;
llm += `- 关于本站 (About): ${SITE_URL}/about/\n`;
llm += `- 说明: 如有任何建议或咨询，请联系作者。\n\n`;
// 最近同步的增量页：便于 AI 爬虫优先发现新内容（GEO）
llm += `## Recently Updated (最近更新)\n`;
for (const id of ['711', '712', '703', '704', '708', '709', '710', '702', '344', '674', '675', '65', '76', '174', '182', '62']) {
  const p = pages[id];
  if (p) llm += `- [${p.title}](${pageAbsUrl(p.section, p.id)})\n`;
}
llm += '\n';

llm += `## Documentation\n`;
llm += `- 中文文档: ${SITE_URL}/zh/docs/\n`;
llm += `- English Docs: ${SITE_URL}/en/docs/\n`;
llm += `## Videos\n`;
llm += `- 中文视频: ${SITE_URL}/zh/videos/\n`;
llm += `- English Videos: ${SITE_URL}/en/videos/\n\n`;
llm += `## Online Tools\n`;
llm += `- 在线工具汇总: ${SITE_URL}/tools/\n`;
llm += `- 扫码快速配置（手机）: ${SITE_URL}/tools/qrconfig-zh.html\n`;
llm += `- 配置参数生成工具（电脑）: ${SITE_URL}/tools/config-gen/\n`;
llm += `- Config generator (English UI): ${SITE_URL}/tools/config-gen/en/\n`;
llm += `- Generator reference (modules and XML tags): ${SITE_URL}/tools/config-gen/en/reference/\n`;
llm += `- Tools (English): ${SITE_URL}/tools/en/\n\n`;
for (const s in SECTION_META) {
  const m = SECTION_META[s];
  llm += `### ${m.label} (${m.labelEn})\n`;
  (nav[s].catalogs || []).forEach(c => {
    const fp = (c.pages && c.pages[0]) ? c.pages[0] : null;
    const link = fp ? pageAbsUrl(fp.section, fp.id) : (SITE_URL + m.prefix + '/');
    llm += `- [${c.name}](${link})\n`;
    (c.subcatalogs || []).forEach(sc => {
      const sfp = (sc.pages && sc.pages[0]) ? sc.pages[0] : null;
      const slink = sfp ? pageAbsUrl(sfp.section, sfp.id) : link;
      llm += `  - [${sc.name}](${slink})\n`;
    });
  });
  llm += '\n';
}
llm += `## Guides (实战指南)\n`;
llm += `- 中文指南: ${SITE_URL}/guides/\n`;
llm += `- English Guides: ${SITE_URL}/guides/en/\n`;
for (const g of GUIDE_LIST) {
  if (g.draft) continue;
  llm += `- [${g.zh.title}](${SITE_URL}/guides/${g.slug}/) / [${g.en.title}](${SITE_URL}/guides/en/${g.slug}/)\n`;
}
llm += `\n## Topics (文档主题)\n`;
for (const t of TOPICS) llm += `- [${t.zh}](${SITE_URL}/zh/topics/${t.slug}/) / [${t.en}](${SITE_URL}/en/topics/${t.slug}/)\n`;
llm += '\n';

llm += `## Templates (场景配置模板)\n`;
llm += `- 中文模板: ${SITE_URL}/templates/\n`;
llm += `- English Templates: ${SITE_URL}/templates/en/\n`;
for (const t of TEMPLATE_LIST) llm += `- [${t.zh.title}](${SITE_URL}/templates/${t.slug}/) / [${t.en.title}](${SITE_URL}/templates/en/${t.slug}/)\n`;
llm += '\n';

llm += `## Downloads (软件下载)\n`;
llm += `- 中文下载页: ${SITE_URL}/downloads/\n`;
llm += `- English Downloads: ${SITE_URL}/downloads/en/\n`;
for (const t of DOWNLOAD_LIST) llm += `- [${t.zh.name}](${SITE_URL}/downloads/${t.slug}/) / [${t.en.name}](${SITE_URL}/downloads/en/${t.slug}/)\n`;
llm += '\n';

llm += `## Products (产品选型)\n`;
llm += `- Products Home (EN): ${SITE_URL}/products/en/\n`;
llm += `- 产品选型首页 (ZH): ${SITE_URL}/products/zh/\n`;
const CAT_LABEL = { host: ['MDVR Hosts', '主机'], camera: ['Cameras', '摄像头'], accessory: ['Accessories', '配件'] };
for (const lang of ['en', 'zh']) for (const ty of ['host', 'camera', 'accessory']) {
  llm += `- ${CAT_LABEL[ty][lang === 'en' ? 0 : 1]}: ${SITE_URL}/products/${lang}/${ty}/\n`;
}
for (const b of PROD.KITS) llm += `- [${b.lang === 'zh' ? b.name : b.nameEn}](${SITE_URL}/products/bundle/${b.id}/)\n`;
llm += '\n';
writeFile('llms.txt', llm);

// IndexNow 验证文件（内容即 key，供 Bing/Yandex/Seznam 校验所有权）
writeFile(INDEXNOW_KEY + '.txt', INDEXNOW_KEY);
console.log('   IndexNow 验证文件已写入: ' + INDEXNOW_KEY + '.txt');

// _headers (Cloudflare Pages)
const headers = `/assets/*
  Cache-Control: public, max-age=31536000, immutable

/*.js
  Cache-Control: public, max-age=86400

/*.css
  Cache-Control: public, max-age=86400

/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), microphone=(), geolocation=()
`;
writeFile('_headers', headers);

// _redirects (Cloudflare Pages)
// 旧版站点结构（Google 仍抓取到的旧 URL）永久 301 迁移到现行结构，避免 404
// - 旧 /en|zh/{host,camera,accessory}/ 分类页 -> 现行 /products/{en,zh}/{...}/
// - 旧 /en、/zh 站点根（语言首页）-> 现行双语入口首页 /
// - 旧 /accessories -> /products
writeFile('_redirects', [
  // 旧版分类页（不带/带结尾斜杠两种写法都覆盖，Cloudflare _redirects 为精确匹配）
  '/en/accessory /products/en/accessory/ 301',
  '/en/accessory/ /products/en/accessory/ 301',
  '/en/host /products/en/host/ 301',
  '/en/host/ /products/en/host/ 301',
  '/en/camera /products/en/camera/ 301',
  '/en/camera/ /products/en/camera/ 301',
  '/zh/accessory /products/zh/accessory/ 301',
  '/zh/accessory/ /products/zh/accessory/ 301',
  '/zh/host /products/zh/host/ 301',
  '/zh/host/ /products/zh/host/ 301',
  '/zh/camera /products/zh/camera/ 301',
  '/zh/camera/ /products/zh/camera/ 301',
  // 旧版语言根（/en、/zh 及其带斜杠变体）-> 现行双语首页 /
  '/en / 301',
  '/en/ / 301',
  '/zh / 301',
  '/zh/ / 301',
  '/accessories/* /products/:splat 301',
  '/products /products/en/ 301',
].join('\n') + '\n');

console.log(`✅ 构建完成: ${count} 个页面 -> dist/`);
console.log(`   sitemap.xml / robots.txt / llms.txt / 404.html / _headers 已生成`);
console.log(`   SITE_URL=${SITE_URL}  VIDEO_BASE=${VIDEO_BASE}`);
