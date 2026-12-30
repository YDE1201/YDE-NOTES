/* 숫자곳간 - 화면 동작
   데이터: data/summaries.js (tools/build_site.py 가 만듦) 또는 data/sample.js (예시)
   인터넷 연결 없이, 파일을 더블클릭해서 열어도 동작하도록 만들었어요. */
function main() {
  "use strict";

  var REAL = window.SUMMARIES || null;
  var DATA = REAL || window.SAMPLE_SUMMARIES || { meta: { total: 45 }, lectures: [] };
  var USING_SAMPLE = !REAL;
  var LECTURES = (DATA.lectures || []).slice();
  LECTURES.forEach(function (l) {
    l.category = l.category || "법인세";
    l.site = l.site || "택스에듀넷";
    l.id = l.id || (l.category + "-" + l.site + "-" + l.no);
    l.date = l.date || l.updated || "";
  });
  LECTURES.sort(function (a, b) { return a.category.localeCompare(b.category) || a.site.localeCompare(b.site) || a.no - b.no; });
  var META = DATA.meta || {};
  var DICT = (DATA.dict || []).slice().sort(function (a, b) { return a.category.localeCompare(b.category) || a.title.localeCompare(b.title); });
  // 사전 항목을 검색·조문 연결에서 강의처럼 다룰 수 있게 해 줘요
  DICT.forEach(function (d) { d._lec = { id: "dict-" + d.id, category: "법인세", keywords: d.keywords || [], title: d.title, isDict: true }; });
  function dictHref(d, sec) { return "#/dict/" + encodeURIComponent(d.id) + (sec ? "/" + sec : ""); }
  var app = document.getElementById("app");

  /* ---------- 작은 도우미 ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function findLecture(id) {
    for (var i = 0; i < LECTURES.length; i++) if (LECTURES[i].id === id) return LECTURES[i];
    for (i = 0; i < LECTURES.length; i++) if (String(LECTURES[i].no) === String(id)) return LECTURES[i];
    return null;
  }
  function isNote(l) { return l && l.site === "핵심 정리"; }  /* 강의가 아니라 직접 정리한 노트 (2026-12-30) */
  function lecLabel(l) { return isNote(l) ? ("0" + l.no).slice(-2) + ". " + l.title : l.no + "강. " + l.title; }
  function lecHref(l, sub) { return "#/lecture/" + encodeURIComponent(l.id) + (sub ? "/" + sub : ""); }
  function courses() {
    var list = [];
    (META.courses || []).forEach(function (c) { list.push({ category: c.category, site: c.site, total: c.total }); });
    LECTURES.forEach(function (l) {
      if (!list.some(function (c) { return c.category === l.category && c.site === l.site; })) list.push({ category: l.category, site: l.site });
    });
    list.forEach(function (c) {
      c.items = LECTURES.filter(function (l) { return l.category === c.category && l.site === c.site; });
      if (!c.total && c.category === "법인세" && c.site === "택스에듀넷") c.total = META.total;
    });
    return list;
  }
  function store(key, val) {
    try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); } catch (e) { return null; }
  }

  /* 한국어 굵은 글씨(**...**) 뒤에 조사가 붙으면 마크다운이 굵게 처리하지 못해서 미리 바꿔 둬요. */
  function prepMarkdown(md) {
    md = String(md || "").replace(/^---[\s\S]*?\n---\s*\n/, "");
    return md.replace(/\*\*([^*\n]+?)\*\*/g, "<strong>$1</strong>");
  }
  function plain(md) {
    return String(md || "")
      .replace(/<[^>]+>/g, "")
      .replace(/\*\*|__|`/g, "")
      .replace(/^\s*[>#|-]+\s?/gm, "")
      .replace(/\|/g, " ")
      .replace(/[ \t]+/g, " ")
      .trim();
  }

  /* ---------- 강의 본문 꾸미기 ---------- */
  var LAW_RE = /((?:국제조세조정에 관한 법률|고용보험 및 산업재해보상보험의 보험료징수 등에 관한 법률|근로자퇴직급여 보장법|주식회사 등의 외부감사에 관한 법률|상법|민법|[가-힣]{1,15}법)\s*)?((?:시행령|시행규칙)\s*)?제\d+조(?:의\d+)?(?:\s*제\d+항)?(?:\s*제\d+호)?/g;

  function badgeLaws(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var nodes = [], n;
    while ((n = walker.nextNode())) {
      if (n.parentNode.closest("th, code, .law, h1, h2, h3, .toc")) continue;
      LAW_RE.lastIndex = 0;
      if (LAW_RE.test(n.nodeValue)) nodes.push(n);
    }
    nodes.forEach(function (node) {
      var frag = document.createDocumentFragment(), text = node.nodeValue, last = 0, m;
      LAW_RE.lastIndex = 0;
      while ((m = LAW_RE.exec(text))) {
        frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        var span = document.createElement("span");
        span.className = "law";
        span.textContent = m[0];
        frag.appendChild(span);
        last = m.index + m[0].length;
      }
      frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
  }

  function makeCases(root) {
    var ps = Array.prototype.slice.call(root.querySelectorAll(":scope > p"));
    ps.forEach(function (p) {
      var first = p.firstElementChild;
      if (!first || first.tagName !== "STRONG" || p.firstChild !== first) return;
      if (!/^\s*사례\s*\d*/.test(first.textContent)) return;
      var box = document.createElement("div");
      box.className = "case";
      p.parentNode.insertBefore(box, p);
      var cur = p;
      do {
        var next = cur.nextElementSibling;
        box.appendChild(cur);
        cur = next;
      } while (cur && !/^(H1|H2|H3|HR)$/.test(cur.tagName) &&
               !(cur.tagName === "P" && cur.firstElementChild && cur.firstChild === cur.firstElementChild &&
                 cur.firstElementChild.tagName === "STRONG" && /^\s*사례/.test(cur.firstElementChild.textContent)));
    });
  }

  function renderMarkdown(md) {
    var div = document.createElement("div");
    div.innerHTML = window.marked ? window.marked.parse(prepMarkdown(md), { gfm: true, breaks: true }) : "<pre>" + esc(md) + "</pre>";
    var sec = 0;
    div.querySelectorAll("h2, h3").forEach(function (h) { h.id = "sec-" + (++sec); });
    div.querySelectorAll("table").forEach(function (t) {
      var w = document.createElement("div");
      w.className = "table-wrap";
      t.parentNode.insertBefore(w, t);
      w.appendChild(t);
    });
    div.querySelectorAll("blockquote").forEach(function (b) {
      if (/^\s*(⚠|주의|개정)/.test(b.textContent)) b.classList.add("warn");
    });
    // 표에서 '조문' 열은 칸 전체를 조문 배지로 보여 줘요
    div.querySelectorAll("table").forEach(function (t) {
      var col = -1;
      t.querySelectorAll("thead th").forEach(function (th, i) { if (col === -1 && /조문|근거/.test(th.textContent)) col = i; });
      if (col === -1) return;
      t.querySelectorAll("tbody tr").forEach(function (tr) {
        var td = tr.children[col];
        if (!td || !/제\d+조/.test(td.textContent)) return;
        var span = document.createElement("span");
        span.className = "law cell";
        while (td.firstChild) span.appendChild(td.firstChild);
        td.appendChild(span);
      });
    });
    makeCases(div);
    badgeLaws(div);
    labelTables(div);
    return div;
  }

  /* ---------- 검색 ---------- */
  var INDEX = null;
  function buildIndex() {
    if (INDEX) return INDEX;
    INDEX = [];
    LECTURES.forEach(function (l) {
      var lines = String(l.md || "").replace(/^---[\s\S]*?\n---\s*\n/, "").split(/\r?\n/);
      var sec = 0, h2 = "", heading = "", secId = "", buf = [];
      function flush() {
        var md = buf.join("\n").trim();
        buf = [];
        if (!md) return;
        // 사례는 따로 떼어서 더 정확히 찾을 수 있게 해요
        var parts = md.split(/\n(?=\*\*\s*사례)/);
        parts.forEach(function (part) {
          var cm = part.match(/^\*\*\s*(사례[^*]*)\*\*/);
          INDEX.push({
            lec: l, secId: secId,
            heading: cm ? (heading ? heading + " › " : "") + cm[1].trim() : (heading || "개요"),
            md: part, text: plain(part).toLowerCase()
          });
        });
      }
      lines.forEach(function (line) {
        var m = line.match(/^(#{1,3})\s+(.*)$/);
        if (m) {
          if (m[1].length === 1) { return; }
          flush();
          sec++;
          secId = "sec-" + sec;
          var t = m[2].replace(/\*\*/g, "").trim();
          if (m[1].length === 2) { h2 = t; heading = t; } else { heading = h2 ? h2 + " › " + t : t; }
          buf.push(line);
          return;
        }
        buf.push(line);
      });
      flush();
      ["qa", "my"].forEach(function (kind) {
        notesList(l, kind).forEach(function (x) {
          INDEX.push({ lec: l, secId: x.id, kind: kind, heading: NOTE_KIND[kind].head + " › " + x.q, md: "**Q. " + x.q + "**\n\n" + x.a,
            text: plain(x.q + "\n" + x.a).toLowerCase() });
        });
      });
    });
    DICT.forEach(function (d) {
      var sec = 0, head = "", buf = [];
      function flush() {
        var md = buf.join("\n").trim(); buf = [];
        if (!md) return;
        INDEX.push({ lec: d._lec, secId: "sec-" + sec, heading: d.title + (head ? " › " + head : ""), md: md, text: plain(d.title + "\n" + md).toLowerCase(),
          href: dictHref(d, sec ? "sec-" + sec : ""), src: "블로그 노트", short: "블로그 노트" });
      }
      String(d.md || "").split(/\r?\n/).forEach(function (line) {
        var m = line.match(/^(#{2,3})\s+(.*)$/);
        if (m) { flush(); sec++; head = m[2].replace(/\*\*/g, "").trim(); }
        buf.push(line);
      });
      flush();
    });
    return INDEX;
  }

  var JOSA = ["으로부터", "에서는", "에게서", "이라면", "인가요", "인지요", "하려면", "하는법", "하는", "되나요", "에서", "으로", "까지", "부터", "에게", "이란", "이랑", "하고", "인지", "은", "는", "이", "가", "을", "를", "에", "의", "도", "로", "와", "과", "만", "란", "요"];
  function variants(tok) {
    var out = [tok];
    JOSA.forEach(function (j) {
      if (tok.length > j.length + 1 && tok.slice(-j.length) === j) out.push(tok.slice(0, -j.length));
    });
    for (var k = tok.length - 1; k >= 2; k--) out.push(tok.slice(0, k));
    return out.filter(function (v, i) { return out.indexOf(v) === i; });
  }
  function countOf(text, w) {
    var c = 0, i = 0;
    while ((i = text.indexOf(w, i)) !== -1) { c++; i += w.length; }
    return c;
  }
  function search(q) {
    var idx = buildIndex();
    var toks = String(q || "").toLowerCase().split(/[\s,.?!·~"'()\[\]{}:;/]+/).filter(function (t) { return t.length >= 2 || /\d/.test(t); });
    if (!toks.length) return { terms: [], results: [] };
    // 전체 요약본에 실제로 나오는 형태로 단어를 맞춰요 (예: "연장은" → "연장")
    var all = idx.map(function (c) { return c.text; }).join("\n");
    var terms = [];
    toks.forEach(function (t) {
      var vs = variants(t);
      for (var i = 0; i < vs.length; i++) if (all.indexOf(vs[i]) !== -1) { terms.push(vs[i]); return; }
    });
    terms = terms.filter(function (v, i) { return terms.indexOf(v) === i; });
    if (!terms.length) return { terms: [], results: [] };
    var results = [];
    idx.forEach(function (c) {
      var score = 0, hit = 0, head = c.heading.toLowerCase();
      var kws = (c.lec.keywords || []).join(" ").toLowerCase();
      terms.forEach(function (t) {
        var n = countOf(c.text, t);
        if (n) { hit++; score += (1 + Math.log(n)) * Math.min(t.length, 6); }
        if (head.indexOf(t) !== -1) score += 6;
        if (kws.indexOf(t) !== -1) score += 1.5;
      });
      if (!hit) return;
      score *= hit / terms.length;
      if (hit === terms.length && terms.length > 1) score *= 1.5;
      results.push({ c: c, score: score });
    });
    results.sort(function (a, b) { return b.score - a.score; });
    return { terms: terms, results: results.slice(0, 30) };
  }
  function highlight(root, terms) {
    if (!terms.length) return;
    var re = new RegExp("(" + terms.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")", "gi");
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    while ((n = walker.nextNode())) { re.lastIndex = 0; if (re.test(n.nodeValue)) nodes.push(n); }
    nodes.forEach(function (node) {
      var span = document.createElement("span");
      span.innerHTML = esc(node.nodeValue).replace(re, "<mark>$1</mark>");
      node.parentNode.replaceChild(span, node);
    });
  }
  function snippet(text, terms, len) {
    len = len || 140;
    var pos = -1;
    terms.forEach(function (t) { var p = text.indexOf(t); if (p !== -1 && (pos === -1 || p < pos)) pos = p; });
    var start = Math.max(0, pos - 40);
    var s = (start > 0 ? "…" : "") + text.slice(start, start + len) + (start + len < text.length ? "…" : "");
    return s.replace(/\n+/g, " ");
  }

  /* ---------- 법령 조문 전체 (data/laws.js, tools/fetch_laws.py 가 받아요) ---------- */
  var LAWIDX = null, LAWALL = "";
  function loadLaws(cb) {
    if (window.LAWS) { buildLawIdx(); cb(true); return; }
    if (loadLaws.failed) { cb(false); return; }
    (loadLaws.wait = loadLaws.wait || []).push(cb);
    if (loadLaws.wait.length > 1) return;
    var sc = document.createElement("script");
    sc.src = "data/laws.js";
    sc.onload = function () { buildLawIdx(); var w = loadLaws.wait; loadLaws.wait = []; w.forEach(function (f) { f(!!window.LAWS); }); };
    sc.onerror = function () { loadLaws.failed = true; var w = loadLaws.wait; loadLaws.wait = []; w.forEach(function (f) { f(false); }); };
    document.head.appendChild(sc);
  }
  function buildLawIdx() {
    if (LAWIDX || !window.LAWS) return;
    LAWIDX = [];
    var parts = [];
    (window.LAWS.laws || []).forEach(function (law) {
      (law.arts || []).forEach(function (a) {
        var low = (a[1] + "\n" + a[2]).toLowerCase();
        LAWIDX.push({ law: law.name, ef: law.ef, no: a[0], title: a[1], text: a[2], chapter: a[3] || "", low: low, key: law.name + " " + a[0] });
        parts.push(low);
      });
    });
    LAWALL = parts.join("\n");
  }
  function findArticle(key) {
    if (!LAWIDX) return null;
    for (var i = 0; i < LAWIDX.length; i++) if (LAWIDX[i].key === key) return LAWIDX[i];
    return null;
  }
  function searchLaws(q, limit) {
    if (!LAWIDX) return [];
    var out = [], seen = {};
    // "법인세법 제60조"처럼 조문을 바로 적으면 그 조문을 맨 앞에
    LAW_RE.lastIndex = 0;
    var m, cite = [];
    while ((m = LAW_RE.exec(q))) { var r = resolveLaw(m[0], null); if (r) cite.push(r.key); }
    cite.forEach(function (k) { var a = findArticle(k); if (a && !seen[k]) { seen[k] = 1; out.push(a); } });
    var rest = q.replace(LAW_RE, " ");
    var toks = String(rest || "").toLowerCase().split(/[\s,.?!·~"'()\[\]{}:;/]+/).filter(function (t) { return t.length >= 2; });
    var terms = [];
    toks.forEach(function (t) {
      var vs = variants(t);
      for (var i = 0; i < vs.length; i++) if (LAWALL.indexOf(vs[i]) !== -1) { terms.push(vs[i]); return; }
    });
    terms = terms.filter(function (v, i) { return terms.indexOf(v) === i; });
    if (terms.length) {
      var scored = [];
      LAWIDX.forEach(function (a) {
        var hit = 0, score = 0, tl = a.title.toLowerCase();
        terms.forEach(function (t) {
          var n = countOf(a.low, t);
          if (n) { hit++; score += (1 + Math.log(n)) * Math.min(t.length, 6); }
          if (tl.indexOf(t) !== -1) score += 12;
        });
        if (!hit) return;
        if (hit < terms.length) score *= 0.3 * hit / terms.length;
        else if (terms.length > 1) score *= 1.5;
        if (/시행규칙/.test(a.law)) score *= 0.8;
        scored.push({ a: a, s: score });
      });
      scored.sort(function (x, y) { return y.s - x.s; });
      scored.forEach(function (x) { if (!seen[x.a.key]) { seen[x.a.key] = 1; out.push(x.a); } });
    }
    return out.slice(0, limit || 10);
  }
  function lawTerms(q) {
    var toks = String(q || "").replace(LAW_RE, " ").toLowerCase().split(/[\s,.?!·~"'()\[\]{}:;/]+/).filter(function (t) { return t.length >= 2; });
    var terms = [];
    toks.forEach(function (t) { var vs = variants(t); for (var i = 0; i < vs.length; i++) if (LAWALL.indexOf(vs[i]) !== -1) { terms.push(vs[i]); return; } });
    return terms;
  }
  // 국세청 해석·판례는 원문 사이트에서 같은 검색어로 찾아요
  var OUT_LINKS = [
    { label: "국세청 해석(질의회신·예규)", url: function (q) { return "https://taxlaw.nts.go.kr/is/USEISA001M.do?schVcb=" + encodeURIComponent(q); } },
    { label: "판례(대법원 등)", url: function (q) { return "https://www.law.go.kr/LSW/precSc.do?menuId=7&query=" + encodeURIComponent(q); } },
    { label: "법령 원문", url: function (q) { return "https://www.law.go.kr/LSW/lsSc.do?menuId=1&query=" + encodeURIComponent(q); } }
  ];
  function outLinks(q) {
    return '<div class="out-links">' + OUT_LINKS.map(function (o) {
      return '<a class="btn ghost" href="' + esc(o.url(q)) + '" target="_blank" rel="noopener">' + esc(o.label) + ' ↗</a>';
    }).join("") + "</div>";
  }

  /* ---------- 검색창 아래 미리보기: 볼 조문 · 국세청 해석 · 강의 목차 ---------- */
  var RULING_RE = /\[((?:서면|사전|법규|기획재정부|조심|국심|법인세과|소득세과|원천세과|부가가치세과|기준)[^\]]*)\]\((https?:[^)\s]+)\)/g;
  function previewData(q) {
    var r = search(q);
    var lawHits = searchLaws(q, 4);
    if (!r.results.length && !lawHits.length) return null;
    var top = r.results.slice(0, 8), laws = [], seen = {}, rulings = [], seenR = {};
    function addLaw(rr, lec) { if (rr && !seen[rr.key]) { seen[rr.key] = 1; laws.push({ r: rr, lec: lec }); } }
    top.forEach(function (x) {
      var c = x.c, m;
      LAW_RE.lastIndex = 0;
      while ((m = LAW_RE.exec(c.md))) addLaw(resolveLaw(m[0], c.lec), c.lec);
      RULING_RE.lastIndex = 0;
      while ((m = RULING_RE.exec(c.md))) if (!seenR[m[1]]) { seenR[m[1]] = 1; rulings.push({ t: m[1], u: m[2], lec: c.lec }); }
    });
    // axtax(krlaw)로 정리해 둔 조문 요지에 검색어가 들어 있으면 함께 보여 줘요
    LECTURES.forEach(function (l) {
      var arts = (l.laws && l.laws.articles) || {};
      Object.keys(arts).forEach(function (k) {
        var hay = (k + " " + arts[k]).toLowerCase();
        if (r.terms.some(function (t) { return hay.indexOf(t) !== -1; })) {
          var mm = k.match(/^(.*?)\s*(제\d+조(?:의\d+)?)$/);
          if (mm) addLaw({ law: mm[1], article: mm[2], key: k }, l);
        }
      });
    });
    var secs = [], seenS = {};
    top.forEach(function (x) {
      var k = x.c.lec.id + "|" + x.c.secId;
      if (!seenS[k] && secs.length < 5) { seenS[k] = 1; secs.push(x.c); }
    });
    // 법령 조문 전체에서 찾은 조문을 앞에
    var fromLaw = lawHits.map(function (a) { return { r: { law: a.law, article: a.no, key: a.key }, lec: null, title: a.title }; });
    laws = fromLaw.concat(laws.filter(function (x) { return !fromLaw.some(function (y) { return y.r.key === x.r.key; }); }));
    return { laws: laws.slice(0, 8), rulings: rulings.slice(0, 5), secs: secs };
  }
  function renderPreview(box, q) {
    q = String(q || "").trim();
    var d = q.length >= 2 ? previewData(q) : null;
    if (!d) { box.hidden = true; box.innerHTML = ""; return; }
    box.innerHTML =
      (d.laws.length ? '<div class="pv-row"><div class="pv-h">볼 조문</div><div class="pv-chips">' + d.laws.map(function (x, i) {
        var has = LECTURES.some(function (o) { return o.laws && o.laws.articles && o.laws.articles[x.r.key]; });
        return '<button type="button" class="chip pv-law' + (has ? " has-note" : "") + '" data-i="' + i + '" title="현행 조문 보기">' +
          esc(x.r.key) + (x.title ? ' <span class="muted">' + esc(x.title) + "</span>" : "") + "</button>";
      }).join("") + "</div></div>" : "") +
      (d.rulings.length ? '<div class="pv-row"><div class="pv-h">국세청 해석</div><div class="pv-list">' + d.rulings.map(function (x) {
        return '<a href="' + esc(x.u) + '" target="_blank" rel="noopener">' + esc(x.t) + ' <span class="muted">↗</span></a>';
      }).join("") + "</div></div>" : "") +
      (d.secs.length ? '<div class="pv-row"><div class="pv-h">볼 강의 목차 · 블로그 노트</div><div class="pv-list">' + d.secs.map(function (c) {
        return '<a href="' + (c.href || lecHref(c.lec, c.secId)) + '"><span class="pv-src">' + esc(c.short || c.lec.no + "강") + "</span> " + esc(c.heading) + "</a>";
      }).join("") + "</div></div>" : "") +
      '<div class="pv-row"><div class="pv-h">원문 사이트에서 찾기</div>' + outLinks(q) + "</div>";
    box.querySelectorAll(".pv-law").forEach(function (b) {
      b.onclick = function () { var x = d.laws[+b.dataset.i]; openLaw(x.r, x.lec); };
    });
    box.hidden = false;
  }
  function attachPreview(input, box) {
    var t = null;
    input.addEventListener("input", function () {
      clearTimeout(t);
      t = setTimeout(function () { renderPreview(box, input.value); }, 180);
    });
    if (input.value) renderPreview(box, input.value);
    loadLaws(function (ok) { if (ok && input.value) renderPreview(box, input.value); });
  }

  /* ---------- 화면들 ---------- */
  function sampleNotice() {
    if (!USING_SAMPLE) return "";
    return '<div class="notice">지금은 <b>예시 화면</b>이에요. 내 컴퓨터의 요약본을 넣으려면 저장소 폴더에서 <b>사이트_업데이트.bat</b> 을 두 번 클릭해 주세요.</div>';
  }

  function viewHome() {
    var oldQ = askLoad().length;
    var progress = courses().map(function (c) {
      var done = c.items.filter(function (l) { return !l.stub; }).length, total = c.total || done || 1, pct = Math.min(100, Math.round(done / total * 100));
      return '<div class="course-prog"><b>' + esc(c.category) + ' › ' + esc(c.site) + '</b>' +
        '<div class="progress"><span style="width:' + pct + '%"></span></div>' +
        '<span class="muted">' + (c.total ? c.total + '개 중 ' + done + '개 완료 (' + pct + '%)' : done + '개 정리됨') + '</span></div>';
    }).join("");
    var recent = LECTURES.filter(function (l) { return !l.stub; }).sort(function (a, b) { return String(b.date || "").localeCompare(String(a.date || "")) || b.no - a.no; }).slice(0, 3);
    app.innerHTML = sampleNotice() + (oldQ ? '<a class="card ask-form" href="#/ask" style="text-decoration:none;color:inherit"><b>이 기기에 예전 질문 ' + oldQ + '개가 남아 있어요</b><span class="muted">질문은 이제 질문함 한 곳에만 모여요. 눌러서 정리해 주세요.</span></a>' : "") +
      '<h1 class="page-title">오늘도 한 걸음씩</h1>' +
      '<p class="page-sub">강의 요약과 실무 도구를 한곳에 모았어요.</p>' +
      '<div class="card course-progs">' + progress + '</div>' +
      '<h2 class="section-h">궁금한 내용 찾기</h2>' +
      '<form class="searchbox" id="homeSearch"><input name="q" placeholder="예: 신고기한 연장, 최초 사업연도" aria-label="검색어"><button class="btn">찾기</button></form>' +
      '<div class="card preview" id="homePv" hidden aria-live="polite"></div>' +
      (recent.length ? '<h2 class="section-h">최근 추가된 요약</h2><div class="lec-list">' + recent.map(lecItem).join("") + "</div>" : "") +
      '<h2 class="section-h">📚 세무 공부</h2><div class="grid">' +
        tile("#/lectures", "📘", "강의 요약", "세목 › 강의 사이트 › 강의별로 요약과 거래처 Q&A를 모아 봐요.") +
        tile("#/search", "🔎", "검색", "강의 요약·블로그 노트·세법 조문에서 찾고, 해석·판례로 이어 줘요.") +
        tile("#/dict", "📖", "블로그 노트", "블로그 주제마다 조문과 실무 포인트를 덧붙였어요.") +
      '</div><h2 class="section-h">🗂 업무 도구</h2><div class="grid">' +
        tile("#/clients", "📊", "거래처 현황", "신고 업무 현황과 거래처 정보를 PC에서 관리해요.") +
        tile("#/collect", "📥", "자료 자동 수집", "거래처 폴더에 모인 홈택스 자료를 거래처·기간별로 보고 바로 열어요.") +
        tile("#/payroll", "💰", "급여 및 4대보험 계산기", "세후·세전 역산, 4대보험, 주휴·연장근로수당을 계산해요.") +
        tile("#/calculator", "🧮", "계산기 · 만들 기능", "만들 예정인 계산기를 모아 뒀어요.", true) +
      "</div>";
    document.getElementById("homeSearch").onsubmit = function (e) {
      e.preventDefault();
      location.hash = "#/search?q=" + encodeURIComponent(this.q.value.trim());
    };
    attachPreview(document.getElementById("homeSearch").q, document.getElementById("homePv"));
  }
  function tile(href, ico, title, desc, soon) {
    return '<a class="card tile" href="' + href + '"><div class="big">' + ico + "</div><h3>" + esc(title) +
      (soon ? ' <span class="pill soon">준비 중</span>' : "") + "</h3><p>" + esc(desc) + "</p></a>";
  }
  function lecItem(l) {
    var kw = (l.keywords || []).slice(0, 5).join(" · ");
    return '<a class="card lec-item" href="' + lecHref(l, l.stub ? "my" : "") + '"><div class="lec-no">' + l.no + "</div><div><h3>" +
      esc(l.title) + (l.lecture_date ? ' <span class="lec-date">(' + esc(l.lecture_date) + ')</span>' : "") +
      (l.stub ? ' <span class="pill soon">요약 준비 중</span>' : "") +
      (l.qa ? ' <span class="pill soon">Q&amp;A ' + qaList(l).length + '</span>' : "") +
      (l.my ? ' <span class="pill mine">내 질문 ' + notesList(l, "my").length + '</span>' : "") + "</h3><p>" +
      esc([l.date ? (isNote(l) ? "정리 " : "요약 ") + l.date : "", l.length, kw].filter(Boolean).join("  |  ")) + "</p></div></a>";
  }

  /* 강의 요약 · 검색 · 블로그 노트(예전 이름: 나의 세무 사전)을 '세무 공부' 하나로 묶어 위에 같은 탭을 둬요 */
  function studyTabs(cur) {
    return '<div class="study-tabs" role="tablist" aria-label="세무 공부">' + [["lectures", "#/lectures", "📘 강의 요약"], ["search", "#/search", "🔎 검색"], ["dict", "#/dict", "📖 블로그 노트"]].map(function (t) {
      return '<a role="tab" class="chip' + (t[0] === cur ? " on" : "") + '" aria-selected="' + (t[0] === cur) + '" href="' + t[1] + '">' + t[2] + "</a>";
    }).join("") + '<a class="chip" href="https://claude.ai/artifact/BozdmExwUqPrC526bARYzG" target="_blank" rel="noopener">✍ 내 질문함 ↗</a></div>';
  }
  var lecCat = "", lecOpen = {};
  function viewLectures() {
    var cs = courses(), cats = [];
    cs.forEach(function (c) { if (cats.indexOf(c.category) === -1) cats.push(c.category); });
    app.innerHTML = sampleNotice() +
      studyTabs("lectures") + '<h1 class="page-title">강의 요약</h1>' +
      '<p class="page-sub">대분류(세목) › 중분류(강의 사이트) › 강의 순서로 모았어요. 총 ' + LECTURES.length + '개</p>' +
      '<div class="chips cat-chips" id="catChips">' + ['전체'].concat(cats).map(function (c) {
        return '<button type="button" class="chip' + ((lecCat || "전체") === c ? " on" : "") + '" data-cat="' + esc(c) + '">' + esc(c) + "</button>";
      }).join("") + "</div>" +
      '<div class="searchbox lec-filter"><input id="lecFilter" placeholder="강의 제목이나 키워드로 거르기" aria-label="강의 거르기"></div>' +
      '<div id="lecTree"></div>';
    var tree = document.getElementById("lecTree");
    function draw(f) {
      f = (f || "").trim().toLowerCase();
      var html = "", lastCat = "";
      cs.forEach(function (c) {
        if (lecCat && lecCat !== "전체" && c.category !== lecCat) return;
        var items = c.items.filter(function (l) {
          return !f || (l.no + " " + l.title + " " + l.date + " " + (l.keywords || []).join(" ")).toLowerCase().indexOf(f) !== -1;
        });
        if (f && !items.length) return;
        if (c.category !== lastCat) { html += '<h2 class="cat-h">' + esc(c.category) + "</h2>"; lastCat = c.category; }
        var total = c.total || (items.length ? Math.max.apply(null, items.map(function (l) { return l.no; })) : 0), have = {};
        c.items.forEach(function (l) { have[l.no] = l; });
        var jump = "";
        if (!f && total > 10) {
          jump = '<div class="lec-jump" aria-label="강의 번호로 바로 가기">';
          for (var n = 1; n <= total; n++) jump += have[n] && !have[n].stub ? '<a href="' + lecHref(have[n]) + '" title="' + esc(have[n].title) + '">' + n + "</a>" : '<span title="아직 요약 전">' + n + "</span>";
          jump += "</div>";
        }
        var body;
        if (!items.length) body = '<p class="muted">아직 정리된 강의가 없어요.</p>';
        else if (f || items.length <= 10) body = '<div class="lec-list">' + items.map(lecItem).join("") + "</div>";
        else {  /* 10강씩 접어 둬요. 가장 최근 묶음만 펼쳐요 */
          var groups = {}, keys = [];
          items.forEach(function (l) { var k = Math.floor((l.no - 1) / 10); if (!groups[k]) { groups[k] = []; keys.push(k); } groups[k].push(l); });
          var last = keys[keys.length - 1];
          body = keys.map(function (k) {
            var gid = c.category + "|" + c.site + "|" + k, open = gid in lecOpen ? lecOpen[gid] : k === last;
            return '<details class="lec-group" data-gid="' + esc(gid) + '"' + (open ? " open" : "") + '><summary><b>' + (k * 10 + 1) + "~" + Math.min(k * 10 + 10, Math.max(total, groups[k][groups[k].length - 1].no)) + '강</b> <span class="muted">' + groups[k].length + "개 · " +
              esc(groups[k].map(function (l) { return l.title.replace(/^\d+[_.\s]*/, ""); }).slice(0, 4).join(", ")) + (groups[k].length > 4 ? " …" : "") + '</span></summary><div class="lec-list">' + groups[k].map(lecItem).join("") + "</div></details>";
          }).join("");
        }
        html += '<section class="site-group"><h3 class="site-h">' + esc(c.site) +
          ' <span class="muted">' + (c.total ? c.items.length + " / " + c.total + "강" : c.items.length + (c.site === "핵심 정리" ? "개" : "강")) + "</span></h3>" + jump + body + "</section>";
      });
      tree.innerHTML = html || '<p class="muted">맞는 강의가 없어요.</p>';
      tree.querySelectorAll(".lec-group").forEach(function (d) { d.addEventListener("toggle", function () { lecOpen[d.dataset.gid] = d.open; }); });
    }
    document.getElementById("catChips").onclick = function (e) {
      var b = e.target.closest("[data-cat]"); if (!b) return;
      lecCat = b.dataset.cat;
      this.querySelectorAll(".chip").forEach(function (x) { x.classList.toggle("on", x === b); });
      draw(document.getElementById("lecFilter").value);
    };
    document.getElementById("lecFilter").oninput = function () { draw(this.value); };
    draw("");
  }

  /* ---------- 강의 머리(분류 경로)와 탭: 요약 | 거래처 Q&A ---------- */
  function lecHead(l, tab) {
    var n = l.qa ? qaList(l).length : 0, nm = l.my ? notesList(l, "my").length : 0;
    return '<div class="lec-head"><div class="crumbs"><a href="#/lectures">' + esc(l.category) + '</a> › ' + esc(l.site) +
      ' › ' + esc(lecLabel(l)) + (l.lecture_date ? ' (' + esc(l.lecture_date) + ')' : "") +
      (l.date ? ' <span class="muted">· ' + (isNote(l) ? "정리 " : "요약 ") + esc(l.date) + '</span>' : "") + '</div>' +
      (isNote(l) && !n && !nm ? "" : '<div class="tabs" role="tablist">' +
      '<a role="tab" class="tab' + (tab === "sum" ? " on" : "") + '" href="' + lecHref(l) + '">' + (isNote(l) ? "핵심 정리" : "강의 요약") + '</a>' +
      (isNote(l) && !n ? "" : '<a role="tab" class="tab' + (tab === "qa" ? " on" : "") + '" href="' + lecHref(l, "qa") + '">거래처 예상 질문' + (n ? " " + n : "") + '</a>') +
      (isNote(l) && !nm ? "" : '<a role="tab" class="tab' + (tab === "my" ? " on" : "") + '" href="' + lecHref(l, "my") + '">내 질문' + (nm ? " " + nm : "") + '</a>') +
      "</div>") + askButton("lecture", l.id, lecLabel(l)) + "</div>";
  }
  function lecNav(l) {
    var i = LECTURES.indexOf(l), prev = LECTURES[i - 1], next = LECTURES[i + 1];
    if (prev && (prev.category !== l.category || prev.site !== l.site)) prev = null;
    if (next && (next.category !== l.category || next.site !== l.site)) next = null;
    return '<div class="doc-nav">' + (prev ? '<a class="card" href="' + lecHref(prev) + '">← ' + esc(lecLabel(prev)) + "</a>" : "<span></span>") +
      (next ? '<a class="card next" href="' + lecHref(next) + '">' + esc(lecLabel(next)) + " →</a>" : "<span></span>") + "</div>";
  }

  /* ---------- 강의별 질문 탭 ----------
     거래처 예상 질문: <이름>.qa.md / 내 질문: <이름>.my.md ('## 질문' 줄 아래에 답변) */
  var NOTE_KIND = {
    qa: { tab: "거래처 예상 질문", head: "거래처 질문", file: ".qa.md", q: "Q",
      sub: "거래처에서 자주 물어볼 만한 질문을 강의 내용으로 답해 두었어요. 답변은 상황에 맞게 다듬어 쓰세요." },
    my: { tab: "내 질문", head: "내 질문", file: ".my.md", q: "내",
      sub: "강의를 듣다 궁금했던 점이에요. 답은 axtax로 현행 조문과 국세청 해석(서면질의 회신 등)을 찾아 달았어요. 근거 문서는 눌러서 원문을 볼 수 있어요." }
  };
  function notesList(l, kind) {
    var key = "_" + kind;
    if (l[key]) return l[key];
    var out = [], cur = null;
    String(l[kind] || "").split(/\r?\n/).forEach(function (line) {
      var m = line.match(/^##\s+(.*)$/);
      if (m) { cur = { q: m[1].replace(/^Q\d*[.)]\s*/, "").trim(), a: [] }; out.push(cur); return; }
      if (cur) cur.a.push(line);
    });
    out.forEach(function (x, i) { x.a = x.a.join("\n").trim(); x.id = kind + "-" + (i + 1); });
    l[key] = out;
    return out;
  }
  function qaList(l) { return notesList(l, "qa"); }
  function viewQA(l, openId, kind) {
    kind = kind || "qa";
    var K = NOTE_KIND[kind], list = notesList(l, kind);
    var base = String(l.file || "강의").replace(/\.(my\.)?md$/, "");
    app.innerHTML = lecHead(l, kind) +
      '<p class="page-sub">' + esc(K.sub) + '</p>' +
      (list.length ? '<div class="qa-list">' + list.map(function (x, i) {
        return '<details class="card qa" id="' + x.id + '"' + (x.id === openId || (kind === "my" && list.length === 1) ? " open" : "") + '><summary><span class="qn">' + K.q + (i + 1) +
          '</span><span class="qq">' + esc(x.q) + '</span></summary><div class="doc qa-a" data-i="' + i + '"></div></details>';
      }).join("") + "</div>" :
      '<div class="card placeholder"><b>아직 질문이 없어요.</b><p class="muted" style="margin:6px 0 0">' +
      (kind === "my" ? "궁금한 점을 클로드에게 말해 주면 답을 찾아 여기에 달아 둘게요. (요약 폴더의 <code>" + esc(base) + ".my.md</code>)" :
        "요약 폴더에 <code>" + esc(base) + ".qa.md</code> 파일이 생기면 여기에 보여요.") + '</p></div>') + lecNav(l);
    app.querySelectorAll(".qa-a").forEach(function (box) {
      var x = list[+box.dataset.i];
      if (!x.a) { box.innerHTML = '<p class="muted">아직 답을 달지 않았어요.</p>'; return; }
      var md = renderMarkdown(x.a);
      box.appendChild(md);
      bindLaws(md, l);
      md.querySelectorAll('a[href^="http"]').forEach(function (a) { a.target = "_blank"; a.rel = "noopener"; });
    });
    document.title = lecLabel(l) + " " + K.head + " · 숫자곳간";
    var t = openId && document.getElementById(openId);
    if (t) { t.scrollIntoView(); t.classList.add("flash"); } else window.scrollTo(0, 0);
  }

  /* ---------- 조문 배지 → 현행 조문 (krlaw 확인본) + 국가법령정보센터 ---------- */
  var LAW_ALIAS = {
    "법인세": { "법": "법인세법", "령": "법인세법 시행령", "시행령": "법인세법 시행령", "칙": "법인세법 시행규칙", "규칙": "법인세법 시행규칙" },
    "부가가치세": { "법": "부가가치세법", "령": "부가가치세법 시행령", "시행령": "부가가치세법 시행령", "칙": "부가가치세법 시행규칙" },
    "소득세": { "법": "소득세법", "령": "소득세법 시행령", "시행령": "소득세법 시행령", "칙": "소득세법 시행규칙" }
  };
  var LAW_SHORT = { "국조법": "국제조세조정에 관한 법률", "조특법": "조세특례제한법", "국기법": "국세기본법", "국징법": "국세징수법",
    "부가세법": "부가가치세법", "외감법": "주식회사 등의 외부감사에 관한 법률" };
  function resolveLaw(text, l) {
    var t = String(text).replace(/\s+/g, " ").trim();
    var m = t.match(/^(.*?)\s*(제\d+조(?:의\d+)?)/);
    if (!m) return null;
    var name = m[1].trim(), alias = LAW_ALIAS[l && l.category] || LAW_ALIAS["법인세"];
    if (!name) name = "법";
    var sub = name.match(/^(.*?)\s*(시행령|시행규칙)$/);
    if (alias[name]) name = alias[name];
    else if (LAW_SHORT[name]) name = LAW_SHORT[name];
    else if (sub && sub[1]) name = (LAW_SHORT[sub[1]] || sub[1]) + " " + sub[2];
    else if (sub && !sub[1]) name = alias[sub[2]] || name;
    return { law: name, article: m[2], key: name + " " + m[2] };
  }
  function lawUrl(r) { return "https://www.law.go.kr/" + encodeURIComponent("법령") + "/" + encodeURIComponent(r.law.replace(/\s+/g, "")) + "/" + encodeURIComponent(r.article); }
  function bindLaws(root, l) {
    root.querySelectorAll(".law, .art").forEach(function (b) {
      if (b.dataset.bound) return;
      var r = resolveLaw(b.textContent, l);
      if (!r) return;
      b.dataset.bound = "1";
      b.classList.add("law-link");
      b.setAttribute("role", "button");
      b.setAttribute("tabindex", "0");
      b.title = r.key + " 현행 조문 보기";
      b.addEventListener("click", function (e) { e.preventDefault(); openLaw(r, l); });
      b.addEventListener("keydown", function (e) { if (e.key === "Enter") openLaw(r, l); });
    });
  }
  function openLaw(r, l) {
    var laws = (l && l.laws) || {}, arts = laws.articles || {}, note = arts[r.key];
    if (!note) LECTURES.some(function (o) {
      var a = o.laws && o.laws.articles;
      if (a && a[r.key]) { laws = o.laws; note = a[r.key]; return true; }
    });
    var sheet = document.getElementById("lawSheet");
    if (!sheet) {
      sheet = document.createElement("div");
      sheet.id = "lawSheet";
      sheet.innerHTML = '<div class="ls-scrim"></div><div class="ls-box card" role="dialog" aria-modal="true" aria-labelledby="lsTitle"></div>';
      document.body.appendChild(sheet);
      sheet.querySelector(".ls-scrim").onclick = function () { sheet.hidden = true; };
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") sheet.hidden = true; });
    }
    var art = findArticle(r.key);
    sheet.querySelector(".ls-box").innerHTML =
      '<div class="ls-top"><h3 id="lsTitle">' + esc(r.key) + (art && art.title ? " (" + esc(art.title) + ")" : "") + '</h3><button type="button" class="btn ghost ls-x" aria-label="닫기">닫기</button></div>' +
      (note ? '<div class="ls-label">현행 조문 요지</div><p class="ls-note">' + esc(note) + '</p>' +
        '<p class="muted ls-src">' + esc(laws.source || "krlaw") + " 기준 · " + esc(laws.checked || "") + " 확인</p>" : "") +
      (art ? '<div class="ls-label">현행 조문 전문</div><div class="ls-full">' + esc(art.text) + '</div>' +
        '<p class="muted ls-src">시행 ' + esc(String(art.ef).replace(/^(\d{4})(\d{2})(\d{2})$/, "$1.$2.$3")) + " 판 · " + esc((window.LAWS || {}).built || "") + " 받음</p>"
        : (note ? "" : '<p class="muted">곳간에 담긴 조문이 아니에요. 아래에서 현행 원문을 바로 볼 수 있어요.</p>')) +
      '<a class="btn" href="' + lawUrl(r) + '" target="_blank" rel="noopener">국가법령정보센터에서 현행 원문 보기</a>';
    sheet.querySelector(".ls-x").onclick = function () { sheet.hidden = true; };
    sheet.hidden = false;
    sheet.querySelector(".ls-x").focus();
    if (!art && !window.LAWS && !loadLaws.failed) loadLaws(function (ok) { if (ok && findArticle(r.key)) openLaw(r, l); });
  }

  function viewStub(l) {
    app.innerHTML = lecHead(l, "sum") + '<div class="card placeholder"><b>이 강의는 아직 요약 전이에요.</b>' +
      '<p class="muted" style="margin:6px 0 0">요약본이 올라오면 여기에 보여요. 먼저 적어 둔 질문은 <a href="' + lecHref(l, "my") + '">내 질문</a> 탭에 있어요.</p></div>' + lecNav(l);
    document.title = lecLabel(l) + " · 숫자곳간";
    window.scrollTo(0, 0);
  }

  var spy = null;
  function viewLecture(id, secId) {
    var l = findLecture(id);
    if (!l) { app.innerHTML = '<p>요약본을 찾지 못했어요. <a href="#/lectures">목록으로</a></p>'; return; }
    var nm = secId && secId.match(/^(qa|my)(-\d+)?$/);
    if (nm) { viewQA(l, nm[2] ? secId : "", nm[1]); return; }
    if (l.stub) { viewStub(l); return; }
    if (l.html) { viewLectureHtml(l, secId); return; }
    var body = renderMarkdown(l.md);
    var heads = body.querySelectorAll("h2, h3");
    var toc = '<details open><summary>목차</summary>' + Array.prototype.map.call(heads, function (h) {
      return '<a class="' + h.tagName.toLowerCase() + '" href="' + lecHref(l, h.id) + '" data-sec="' + h.id + '">' + esc(h.textContent) + "</a>";
    }).join("") + "</details>";
    var i = LECTURES.indexOf(l), prev = LECTURES[i - 1], next = LECTURES[i + 1];
    app.innerHTML = lecHead(l, "sum") + '<div class="lecture"><aside class="toc">' + toc + '</aside><article class="doc"><div class="doc-meta">' +
      (l.source ? "<span>" + esc(l.source) + "</span>" : "") + (l.length ? "<span>" + esc(l.length) + "</span>" : "") +
      (l.updated ? "<span>정리 " + esc(l.updated) + "</span>" : "") + '</div><div id="docBody"></div>' + lecNav(l) + "</article></div>";
    document.getElementById("docBody").appendChild(body);
    bindLaws(body, l);
    if (window.innerWidth <= 1100) app.querySelector(".toc details").removeAttribute("open");
    document.title = lecLabel(l) + " · 숫자곳간";

    if (spy) spy.disconnect();
    if ("IntersectionObserver" in window) {
      spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          app.querySelectorAll(".toc a").forEach(function (a) { a.classList.toggle("on", a.dataset.sec === e.target.id); });
        });
      }, { rootMargin: "-70px 0px -70% 0px" });
      heads.forEach(function (h) { spy.observe(h); });
    }
    if (secId) {
      var t = document.getElementById(secId);
      if (t) { t.scrollIntoView(); t.classList.remove("flash"); void t.offsetWidth; t.classList.add("flash"); return; }
    }
    window.scrollTo(0, 0);
  }

  /* 휴대폰에서는 표를 한 줄씩 카드로 쌓아 보여 줘요. 칸마다 제목(머리글)을 붙여 둬요. */
  function labelTables(root) {
    root.querySelectorAll("table").forEach(function (t) {
      var heads = Array.prototype.map.call(t.querySelectorAll("thead th"), function (th) { return th.textContent.trim(); });
      if (!heads.length) return;
      t.classList.add("stack");
      t.querySelectorAll("tbody tr").forEach(function (tr) {
        Array.prototype.forEach.call(tr.children, function (td, i) { if (heads[i]) td.setAttribute("data-label", heads[i]); });
      });
    });
  }
  var STACK_CSS = "@media (max-width:640px){" +
    "table.stack{min-width:0 !important;width:100%;border:0}" +
    "table.stack thead{display:none}" +
    "table.stack,table.stack tbody,table.stack tr,table.stack td{display:block;width:100%}" +
    "table.stack tr{padding:12px 14px;border-bottom:1px solid var(--line)}" +
    "table.stack tr:last-child{border-bottom:0}" +
    "table.stack td{border:0 !important;padding:2px 0 !important;white-space:normal !important}" +
    "table.stack td:first-child{font-weight:700;font-size:1.02em;padding-bottom:6px !important}" +
    "table.stack td:not(:first-child)[data-label]::before{content:attr(data-label);display:block;font-size:12px;font-weight:600;color:var(--muted, var(--text-2));margin-top:4px}" +
    "table.stack td:empty{display:none}" +
    "table.stack .art,table.stack .law{white-space:normal}" +
    ".tbl,.table-wrap{overflow-x:visible}" +
    "}";

  /* 강의 요약 작업에서 따로 꾸민 페이지(.html)가 있으면 그 디자인 그대로 보여 줘요.
     페이지의 스타일이 곳간 화면과 섞이지 않도록 Shadow DOM 안에 넣어요. */
  function lectureCss(css) {
    return String(css || "")
      .replace(/:root:not\(\[data-theme="light"\]\)/g, ':host(:not([data-theme="light"]))')
      .replace(/:root\[data-theme="dark"\]/g, ':host([data-theme="dark"])')
      .replace(/:root\b/g, ":host")
      .replace(/(^|[}\s,])body\s*\{/g, "$1.lec-body{")
      + "\n:host{display:block}" +
      "\n.lec-body{padding:0 !important;background:transparent}" +
      "\nnav.toc{top:76px !important}" +
      "\n.law-link{cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px}.law-link:hover{outline:2px solid var(--accent)}" +
      "\nmain{grid-template-columns:minmax(0,1fr)}main>*{min-width:0}" +
      "\n.flash{animation:flash 1.6s ease-out}@keyframes flash{from{background:var(--accent-soft)}to{background:transparent}}";
  }
  function norm(t) { return String(t || "").replace(/^[\s\d.\-·]+/, "").replace(/[^0-9a-z가-힣]/gi, "").toLowerCase(); }
  function viewLectureHtml(l, secId) {
    if (l.fontHref && !document.querySelector('link[data-lec-font]')) {
      var lk = document.createElement("link");
      lk.rel = "stylesheet"; lk.href = l.fontHref; lk.setAttribute("data-lec-font", "1");
      document.head.appendChild(lk);
    }
    var i = LECTURES.indexOf(l), prev = LECTURES[i - 1], next = LECTURES[i + 1];
    app.innerHTML = lecHead(l, "sum") + '<div class="lec-host"></div>' + lecNav(l);
    var host = app.querySelector(".lec-host");
    var theme = document.documentElement.getAttribute("data-theme");
    if (theme) host.setAttribute("data-theme", theme);
    var root = host.attachShadow({ mode: "open" });
    root.innerHTML = "<style>" + lectureCss(l.css) + STACK_CSS + '</style><div class="lec-body">' + l.html + "</div>";
    labelTables(root);
    bindLaws(root, l);
    // 페이지 안 목차 링크(#concept 등)는 그 자리로 스크롤만 해요
    root.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) return;
      var t = root.getElementById(a.getAttribute("href").slice(1));
      if (t) { e.preventDefault(); t.scrollIntoView({ behavior: "smooth" }); }
    });
    document.title = lecLabel(l) + " · 숫자곳간";
    if (secId) {
      // 검색 결과에서 왔으면, 요약본의 같은 제목을 이 페이지에서 찾아 보여 줘요
      var md = renderMarkdown(l.md), h = md.querySelector("#" + secId);
      var want = norm(h && h.textContent);
      var target = null;
      if (want) {
        root.querySelectorAll("h2, h3, .case .q, .case, section").forEach(function (el) {
          if (target) return;
          var t = norm(el.matches(".case") ? (el.querySelector(".q") || el).textContent : el.textContent);
          if (t && (t === want || (want.length >= 4 && t.indexOf(want) === 0) || (t.length >= 4 && want.indexOf(t) === 0))) target = el;
        });
        if (!target) {
          root.querySelectorAll("h2, h3, .case .q").forEach(function (el) {
            var t = norm(el.textContent);
            if (!target && t.length >= 2 && (want.indexOf(t) !== -1 || t.indexOf(want) !== -1)) target = el;
          });
        }
      }
      if (target) { target.scrollIntoView(); target.classList.add("flash"); return; }
    }
    window.scrollTo(0, 0);
  }

  function viewSearch(q) {
    var kws = [];
    LECTURES.forEach(function (l) { (l.keywords || []).forEach(function (k) { if (kws.indexOf(k) === -1) kws.push(k); }); });
    kws = kws.sort(function () { return Math.random() - 0.5; }).slice(0, 12);
    app.innerHTML = sampleNotice() +
      studyTabs("search") + '<h1 class="page-title">검색</h1>' +
      '<p class="page-sub">강의 요약·거래처 질문·내 질문과 주요 세법 조문 전체에서 찾고, 국세청 해석과 판례는 원문 사이트로 바로 이어 드려요. 단어만 넣어도 아래에 볼 조문과 강의 목차가 바로 보여요.</p>' +
      '<form class="searchbox" id="searchForm"><input name="q" id="q" placeholder="예: 외부감사 끝나지 않으면 신고기한 연장" aria-label="검색어" value="' + esc(q) + '"><button class="btn">찾기</button></form>' +
      '<div class="card preview" id="pv" hidden aria-live="polite"></div>' +
      (kws.length ? '<div class="chips">' + kws.map(function (k) { return '<a class="chip" href="#/search?q=' + encodeURIComponent(k) + '">' + esc(k) + "</a>"; }).join("") + "</div>" : "") +
      '<div id="results" style="margin-top:22px"></div>';
    var form = document.getElementById("searchForm");
    attachPreview(form.q, document.getElementById("pv"));
    form.onsubmit = function (e) {
      e.preventDefault();
      location.hash = "#/search?q=" + encodeURIComponent(form.q.value.trim());
    };
    if (!q) { document.getElementById("q").focus(); return; }
    var r = search(q), box = document.getElementById("results");
    box.innerHTML = "";
    var lawBox = document.createElement("div");
    function drawLaws() {
      var hits = searchLaws(q, 8), terms = lawTerms(q);
      lawBox.innerHTML = '<h2 class="section-h">법령 조문' + (hits.length ? " " + hits.length + "개" : "") + '</h2>' +
        (hits.length ? hits.map(function (a, i) {
          return '<button type="button" class="card result law-hit" data-i="' + i + '"><div class="src">' + esc(a.law) + (a.chapter ? " · " + esc(a.chapter) : "") +
            "</div><h4>" + esc(a.no) + (a.title ? " (" + esc(a.title) + ")" : "") + "</h4><p>" + esc(snippet(a.text, terms.length ? terms : [""], 160)) + "</p></button>";
        }).join("") : (window.LAWS ? '<p class="muted">곳간에 담긴 세법 조문에서는 찾지 못했어요.</p>' :
          '<p class="muted">' + (loadLaws.failed ? "아직 법령 조문을 받지 않았어요. PC에서 사이트_업데이트.bat 을 한 번 실행하면 주요 세법 조문이 들어와요." : "법령 조문을 불러오는 중이에요…") + "</p>")) +
        '<h2 class="section-h">국세청 해석 · 판례</h2><p class="muted" style="margin:0 0 8px">같은 검색어로 원문 사이트를 새 탭에서 열어요.</p>' + outLinks(q);
      lawBox.querySelectorAll(".law-hit").forEach(function (b) {
        b.onclick = function () { var a = hits[+b.dataset.i]; openLaw({ law: a.law, article: a.no, key: a.key }, null); };
      });
      lawBox.querySelectorAll(".law-hit").forEach(function (b) { highlight(b, terms); });
    }
    if (!r.results.length) {
      box.innerHTML = '<p class="muted">강의 요약과 질문에서는 "' + esc(q) + '"와 맞는 내용을 찾지 못했어요.</p>';
      box.appendChild(lawBox);
      drawLaws();
      loadLaws(function () { drawLaws(); });
      return;
    }
    var top = r.results[0].c;
    var topMd = top.md.length > 1500 ? top.md.slice(0, top.md.lastIndexOf("\n", 1500)) + "\n\n…" : top.md;
    var ans = document.createElement("div");
    ans.className = "card answer";
    ans.innerHTML = '<div class="label">강의 요약·질문·블로그 노트에서 가장 가까운 내용</div><h3>' + esc(top.src || lecLabel(top.lec)) + " › " + esc(top.heading) +
      '</h3><div class="doc" id="ansBody"></div><p style="margin:12px 0 0"><a class="btn" href="' + (top.href || lecHref(top.lec, top.secId)) +
      '">본문에서 보기</a></p><p class="muted" style="font-size:13px;margin:10px 0 0">강의 요약·질문에 적힌 내용을 그대로 찾아 보여 드려요. 실제 적용 전에는 조문을 한 번 더 확인하세요.</p>';
    var rendered = renderMarkdown(topMd);
    rendered.querySelectorAll("h2, h3").forEach(function (h) { h.remove(); });
    ans.querySelector("#ansBody").appendChild(rendered);
    highlight(rendered, r.terms);
    box.appendChild(ans);
    box.appendChild(lawBox);
    drawLaws();
    loadLaws(function () { drawLaws(); });
    if (r.results.length > 1) {
      var more = document.createElement("div");
      more.innerHTML = '<h2 class="section-h">다른 관련 내용 ' + (r.results.length - 1) + "개</h2>" +
        r.results.slice(1).map(function (x) {
          return '<a class="card result" href="' + (x.c.href || lecHref(x.c.lec, x.c.secId)) + '"><div class="src">' + esc(x.c.src || lecLabel(x.c.lec)) +
            "</div><h4>" + esc(x.c.heading) + "</h4><p>" + esc(snippet(plain(x.c.md), r.terms)) + "</p></a>";
        }).join("");
      highlight(more, r.terms);
      box.appendChild(more);
    }
  }

  /* ---------- 블로그 노트 (예전 이름 나의 세무 사전 · 블로그 주제마다 조문·실무를 덧붙인 내 사전) ---------- */
  function viewDict() {
    var cats = [];
    DICT.forEach(function (d) { if (cats.indexOf(d.category) === -1) cats.push(d.category); });
    app.innerHTML = studyTabs("dict") + '<h1 class="page-title">블로그 노트</h1>' +
      '<p class="page-sub">블로그에 쉽게 풀어 쓴 주제마다 조문·해석·실무 포인트를 덧붙였어요. 조문을 누르면 현행 조문이 떠요.</p>' +
      (DICT.length ? '<div class="searchbox"><input id="dictFilter" placeholder="주제나 단어로 거르기" aria-label="블로그 노트 거르기"></div><p class="muted dict-tip">카테고리를 누르면 펼쳐지고 접혀요. 찾기 칸에 적으면 맞는 항목이 모두 펼쳐져요.</p><div id="dictList"></div>' :
        '<div class="card placeholder"><b>아직 블로그 노트가 없어요.</b><p class="muted" style="margin:6px 0 0">블로그 주제를 알려 주면 클로드가 항목을 만들어 \'나의 업무 노트\\사전\' 폴더에 넣어 둬요.</p></div>');
    if (!DICT.length) return;
    function draw(f) {
      f = String(f || "").toLowerCase();
      document.getElementById("dictList").innerHTML = cats.map(function (c) {
        var items = DICT.filter(function (d) { return d.category === c && (!f || (d.title + " " + (d.keywords || []).join(" ") + " " + d.md).toLowerCase().indexOf(f) !== -1); });
        if (!items.length) return "";
        var on = f || OPEN.indexOf(c) !== -1;
        return '<details class="dict-cat" data-cat="' + esc(c) + '"' + (on ? " open" : "") + '><summary><span class="dict-cat-t">' + esc(c) + '</span> <span class="dict-cat-n">' + items.length + '개</span></summary><div class="lec-list">' + items.map(function (d) {
          return '<a class="card lec-item" href="' + dictHref(d) + '"><div class="lec-no">📖</div><div><h3>' + esc(d.title) + (d.draft ? ' <span class="pill soon">살 붙이기 전</span>' : "") + '</h3><p>' +
            esc([d.blog_date ? "블로그 " + d.blog_date : "", (d.keywords || []).slice(0, 5).join(" · ")].filter(Boolean).join("  |  ")) + "</p></div></a>";
        }).join("") + "</div></details>";
      }).join("") || '<p class="muted">맞는 항목이 없어요.</p>';
      /* 펼침 상태는 이 기기에 기억 (검색 중에 펼친 건 기억하지 않음) */
      document.querySelectorAll("#dictList details.dict-cat").forEach(function (el) {
        el.addEventListener("toggle", function () {
          if (f) return;
          var c = el.dataset.cat, i = OPEN.indexOf(c);
          if (el.open && i === -1) OPEN.push(c); if (!el.open && i !== -1) OPEN.splice(i, 1);
          store("dict-open", JSON.stringify(OPEN));
        });
      });
    }
    var OPEN; try { OPEN = JSON.parse(store("dict-open") || "[]") || []; } catch (e) { OPEN = []; }
    draw("");
    document.getElementById("dictFilter").oninput = function () { draw(this.value); };
  }
  function viewDictEntry(id, sec) {
    var d = DICT.filter(function (x) { return x.id === id; })[0];
    if (!d) { app.innerHTML = '<p>블로그 노트를 찾지 못했어요. <a href="#/dict">블로그 노트로</a></p>'; return; }
    app.innerHTML = '<div class="lec-head"><div class="crumbs"><a href="#/dict">블로그 노트</a> › ' + esc(d.category) + '</div></div>' +
      '<h1 class="page-title">' + esc(d.title) + '</h1>' + askButton("dict", d.id, d.title) +
      (d.blog ? '<p style="margin:0 0 14px"><a class="btn ghost" href="' + esc(d.blog) + '" target="_blank" rel="noopener">블로그 글 보기 ↗</a>' +
        (d.blog_date ? ' <span class="muted">' + esc(d.blog_date) + ' 발행</span>' : "") + "</p>" : "") +
      '<article class="card doc" id="dictBody"></article>';
    var body = renderMarkdown(d.md);
    document.getElementById("dictBody").appendChild(body);
    bindLaws(body, d._lec);
    body.querySelectorAll('a[href^="http"]').forEach(function (a) { a.target = "_blank"; a.rel = "noopener"; });
    document.title = d.title + " · 블로그 노트";
    var t = sec && document.getElementById(sec);
    if (t) { t.scrollIntoView(); t.classList.add("flash"); } else window.scrollTo(0, 0);
  }

  /* ---------- 거래처 현황 (PC 전용) ----------
     원본: data/clients.js (위하고 수임처에서 뽑은 기본 정보, PC에만 있음)
     내가 고친 값·새 거래처·수임해지·신고 완료 체크·내 항목은 이 PC 브라우저(localStorage "clients-extra")에만 저장.
     백업 .json 으로 내려받고 불러올 수 있어요. 주민등록번호·비밀번호 칸은 만들지 않아요. */
  var CX_KEY = "clients-extra";
  var SECRET_RE = /주민|비밀\s*번호|비번|암호|password|passwd|\bpw\b|패스워드|PIN|핀번호|보안카드|OTP/i;
  var MGR_FIELDS = [["main", "주담당"], ["wht", "원천세"], ["yearend", "연말정산"], ["book", "기장"], ["vat", "부가세"], ["corp", "법인세"], ["inc", "소득세"], ["site", "사업장현황신고"]];
  var INS_FIELDS = [["health", "건강보험"], ["pension", "국민연금"], ["employ", "고용보험"], ["accident", "산재보험"]];
  function cxLoad() { var x; try { x = JSON.parse(store(CX_KEY) || "null"); } catch (e) {} x = x || {}; x.fields = x.fields || []; x.values = x.values || {}; x.added = x.added || []; x.done = x.done || {}; return x; }
  function cxSave(x) { store(CX_KEY, JSON.stringify(x)); }
  function baseId(c) { return "c" + String(c.code || c.name).replace(/[^0-9A-Za-z가-힣]/g, ""); }
  function migrateKeys(x) { /* 예전 저장 키("코드|상호")를 새 id 로 옮겨요 */
    Object.keys(x.values).forEach(function (k) {
      if (k.indexOf("|") === -1) return;
      var code = k.split("|")[0], id = "c" + code.replace(/[^0-9A-Za-z가-힣]/g, "");
      x.values[id] = Object.assign({}, x.values[k], x.values[id] || {}); delete x.values[k];
    });
  }
  function allClients() {
    var x = cxLoad(); migrateKeys(x);
    var base = ((window.CLIENTS || {}).clients || []).map(function (c) {
      var d = { id: baseId(c), name: c.name, type: c.type, bizno: c.bizno, ceo: c.ceo, biz: c.biz, item: c.item, office: c.office, tel: c.tel, addr: c.addr, code: c.code,
        status: "수임중", kind: "기장", vat: "", wht: "", payday: "", fy: "12", pay: "", email: "", ins: {}, mgr: {}, custom: {} };
      return { d: d, base: true };
    });
    var added = x.added.map(function (d) { return { d: d, base: false }; });
    return base.concat(added).map(function (o) {
      var v = x.values[o.d.id] || {}, c = Object.assign({}, o.d, v);
      c.ins = Object.assign({}, o.d.ins, v.ins || {}); c.mgr = Object.assign({}, o.d.mgr, v.mgr || {}); c.custom = Object.assign({}, v.custom || {});
      x.fields.forEach(function (f) { if (v[f.id] !== undefined && c.custom[f.id] === undefined) c.custom[f.id] = v[f.id]; });
      c._base = o.base; c._orig = o.d; return c;
    }).sort(function (a, b) { return String(a.code || "~").localeCompare(String(b.code || "~")) || a.name.localeCompare(b.name, "ko"); });
  }
  function mgrOf(c, k) { return (c.mgr && (c.mgr[k] || c.mgr.main)) || "미정"; }

  /* 신고 일정: 오늘 기준으로 가까운 기한을 만들어요 (일반적인 법정 기한, 휴일 순연은 반영하지 않아요) */
  function ymd(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function endOf(y, m) { return new Date(y, m + 1, 0); }  /* m: 0-11 */
  function dday(d, today) { return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - today) / 86400000); }
  function buildTasks(list, today) {
    var T = [], y = today.getFullYear(), m = today.getMonth(), act = list.filter(function (c) { return c.status !== "수임해지"; });
    function add(t) { if (t.targets.length) T.push(t); }
    [1, 0].forEach(function (back) {  /* 지난달·이번 달 지급분 */
      var pm = new Date(y, m - back, 1), py = pm.getFullYear(), pmo = pm.getMonth();
      add({ id: "wht-" + ymd(pm).slice(0, 7), group: "원천세", label: (pmo + 1) + "월 지급분", deadline: new Date(py, pmo + 1, 10), mgr: "wht",
        targets: act.filter(function (c) { return c.wht === "월"; }) });
      add({ id: "simple-" + ymd(pm).slice(0, 7), group: "간이지급명세서", label: (pmo + 1) + "월 지급분", deadline: endOf(py, pmo + 1), mgr: "wht",
        targets: act.filter(function (c) { return c.pay === "예"; }) });
      add({ id: "payroll-" + ymd(pm).slice(0, 7), group: "급여 작업", label: (pmo + 1) + "월 귀속", deadline: endOf(py, pmo), mgr: "wht",
        targets: act.filter(function (c) { return c.pay === "예"; }) });
    });
    /* 반기 원천세: 1~6월분 7/10, 7~12월분 1/10 */
    var half = m < 6 ? { label: (y - 1) + "년 7~12월분", d: new Date(y, 0, 10), id: (y - 1) + "H2" } : { label: y + "년 1~6월분", d: new Date(y, 6, 10), id: y + "H1" };
    if (m >= 6) half = { label: y + "년 1~6월분", d: new Date(y, 6, 10), id: y + "H1" };
    if (m >= 7) half = { label: y + "년 7~12월분", d: new Date(y + 1, 0, 10), id: y + "H2" };
    add({ id: "whth-" + half.id, group: "원천세(반기)", label: half.label, deadline: half.d, mgr: "wht", targets: act.filter(function (c) { return c.wht === "반기"; }) });
    /* 부가세: 다음 기한 하나 */
    var vatDues = [[0, 25, "2기 확정", -1], [3, 25, "1기 예정", 0], [6, 25, "1기 확정", 0], [9, 25, "2기 예정", 0], [12, 25, "2기 확정", 0]];
    var nv = vatDues.map(function (v) { return { d: new Date(y, v[0], v[1]), label: (y + (v[3] || 0) + (v[0] === 12 ? 0 : 0)) + "년 " + v[2], raw: v }; })
      .filter(function (v) { return dday(v.d, today) >= -5; })[0];
    if (nv) {
      var vy = nv.raw[0] === 0 ? y - 1 : y;
      nv.label = vy + "년 " + nv.raw[2];
      var isFinal2 = nv.raw[2] === "2기 확정";
      add({ id: "vat-" + vy + nv.raw[2], group: "부가가치세", label: nv.label, deadline: nv.d, mgr: "vat",
        targets: act.filter(function (c) { return c.vat === "과세" || (isFinal2 && c.vat === "간이"); }) });
    }
    /* 사업장현황신고: 면세 개인, 2/10 */
    var sd = new Date(m >= 2 ? y + 1 : y, 1, 10);
    add({ id: "site-" + (sd.getFullYear() - 1), group: "사업장현황신고", label: (sd.getFullYear() - 1) + "년 귀속", deadline: sd, mgr: "site",
      targets: act.filter(function (c) { return c.type === "개인" && c.vat === "면세"; }) });
    /* 법인세 신고(결산월+3개월 말일)·중간예납(결산월+8개월 말일), 결산월별로 묶어요 */
    var fys = {};
    act.filter(function (c) { return c.type === "법인"; }).forEach(function (c) { var f = parseInt(c.fy, 10) || 12; (fys[f] = fys[f] || []).push(c); });
    Object.keys(fys).forEach(function (f) {
      f = +f;
      [["법인세 신고", 3], ["법인세 중간예납", 8]].forEach(function (k) {
        var best = null;
        [-1, 0, 1].forEach(function (dy) { var d = endOf(y + dy, f - 1 + k[1]); if (dday(d, today) >= -30 && (!best || d < best)) best = d; });
        if (!best) return;
        var fyY = new Date(best.getFullYear(), best.getMonth() - k[1], 1);
        add({ id: (k[1] === 3 ? "corp-" : "corpmid-") + ymd(fyY).slice(0, 7), group: k[0], label: f + "월 결산 " + (k[1] === 3 ? fyY.getFullYear() + "사업연도" : (fyY.getFullYear() + 1) + "사업연도"), deadline: best, mgr: "corp", targets: fys[f] });
      });
    });
    /* 종합소득세: 개인 5/31 (성실신고 6/30은 메모로) */
    var inc = new Date(m >= 6 ? y + 1 : y, 4, 31);
    add({ id: "inc-" + (inc.getFullYear() - 1), group: "종합소득세", label: (inc.getFullYear() - 1) + "년 귀속", deadline: inc, mgr: "inc", targets: act.filter(function (c) { return c.type === "개인"; }) });
    return T.sort(function (a, b) { return a.deadline - b.deadline; });
  }

  function loadClients(cb) {
    if (window.CLIENTS) { cb(true); return; }
    if (loadClients.failed) { cb(false); return; }
    var sc = document.createElement("script");
    sc.src = "data/clients.js";
    sc.onload = function () { cb(!!window.CLIENTS); };
    sc.onerror = function () { loadClients.failed = true; cb(false); };
    document.head.appendChild(sc);
  }
  function viewClients(id) {
    app.innerHTML = '<h1 class="page-title">거래처 현황</h1><p class="page-sub">불러오는 중이에요…</p>';
    loadClients(function (ok) {
      if (!ok) {
        app.innerHTML = '<h1 class="page-title">거래처 현황</h1>' +
          '<div class="card placeholder"><b>이 화면은 내 PC의 곳간에서만 열려요.</b><p class="muted" style="margin:6px 0 0">거래처 자료는 인터넷(휴대폰용 곳간)에 올리지 않아요. PC에서 사이트_열기로 열어 주세요.</p></div>';
        return;
      }
      if (id) clientEdit(id); else clientMain();
    });
  }

  function clientMain() {
    var list = allClients(), today = new Date(); today = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    var x = cxLoad(), tasks = buildTasks(list, today), showGone = clientMain.showGone || false;
    function doneOf(t) { return x.done[t.id] || {}; }
    var up = tasks.filter(function (t) { var dd = dday(t.deadline, today); return dd >= -3 && dd <= 30; });
    var chips = up.map(function (t) {
      var dd = dday(t.deadline, today), dn = t.targets.filter(function (c) { return doneOf(t)[c.id]; }).length, all = dn === t.targets.length;
      return '<a class="dl-chip' + (all ? " ok" : dd <= 5 ? " hot" : "") + '" href="#task-' + esc(t.id) + '"><b>' + (dd === 0 ? "D-day" : dd > 0 ? "D-" + dd : "D+" + (-dd)) + "</b> " + esc(t.group) +
        ' <span class="muted">' + (t.deadline.getMonth() + 1) + "/" + t.deadline.getDate() + " · " + dn + "/" + t.targets.length + (all ? " 완료 ✓" : "") + "</span></a>";
    }).join("");
    var cards = tasks.filter(function (t) { return dday(t.deadline, today) >= -45 && dday(t.deadline, today) <= 90; }).map(function (t) {
      var dn = doneOf(t);
      var tot = t.targets.length, td = t.targets.filter(function (c) { return dn[c.id]; }).length;
      function bar(lbl, d, n, strong) {
        var pct = n ? Math.round(d / n * 100) : 0;
        return '<div class="tk-row"><span class="tk-name">' + (strong ? "<b>" + esc(lbl) + "</b>" : esc(lbl)) + '</span><span class="tk-num"><b>' + d + "</b>/" + n + " (" + pct + "%)" + (n - d ? ' <span class="tk-left">·' + (n - d) + "</span>" : "") + '</span><span class="tk-bar"><i style="width:' + pct + '%"></i></span></div>';
      }
      var dd = dday(t.deadline, today);
      return '<section class="card tk" id="task-' + esc(t.id) + '"><h3>' + esc(t.group) + ' <span class="muted">' + esc(t.label) + "</span></h3>" +
        '<p class="muted tk-due">기한 ' + ymd(t.deadline) + " · " + (dd >= 0 ? "D-" + dd : (td < tot ? "기한 " + (-dd) + "일 지남" : "끝남")) + "</p>" +
        bar("전체", td, tot, true) +
        '<details class="tk-list"><summary>거래처별 체크</summary><ul>' + t.targets.map(function (c) {
          return '<li><label><input type="checkbox" data-task="' + esc(t.id) + '" data-cid="' + esc(c.id) + '"' + (dn[c.id] ? " checked" : "") + "> " + esc(c.name) + "</label></li>";
        }).join("") + "</ul></details></section>";
    }).join("");
    var shown = list.filter(function (c) { return showGone || c.status !== "수임해지"; });
    var gone = list.filter(function (c) { return c.status === "수임해지"; }).length;
    var cols = [["code", "코드"], ["name", "상호"], ["status", "수임상태"], ["kind", "수임구분"], ["bizno", "사업자번호"], ["type", "법인·개인"], ["vat", "과세유형"], ["fy", "결산월"], ["wht", "원천세"]];
    function cell(c, k) { return k.indexOf("mgr.") === 0 ? (c.mgr[k.slice(4)] || "") : (k === "fy" && c[k] ? c[k] + "월" : (c[k] || "")); }
    var needSetup = list.filter(function (c) { return !c.vat || !c.wht; }).length;
    app.innerHTML = '<h1 class="page-title">거래처 현황 <span class="muted" style="font-size:15px;font-weight:500">총 ' + (list.length - gone) + "곳" + (gone ? " (수임해지 " + gone + "곳 제외)" : "") + "</span></h1>" +
      (needSetup ? '<div class="card ask-form"><b>' + needSetup + '곳은 과세유형·원천세 유형이 비어 있어요.</b><span class="muted">상호를 눌러 채우면 아래 신고 현황에 대상으로 잡혀요.</span></div>' : "") +
      '<section class="card"><h2 class="section-h" style="margin-top:0">📅 다가오는 신고기한 <span class="muted">30일 이내</span></h2><div class="dl-chips">' + (chips || '<span class="muted">30일 안에 기한이 없어요.</span>') + "</div></section>" +
      '<h2 class="section-h">신고 업무 현황</h2><div class="tk-grid">' + (cards || '<p class="muted">대상 거래처가 있는 신고가 없어요. 거래처 정보를 채워 주세요.</p>') + "</div>" +
      '<h2 class="section-h">거래처 목록</h2>' +
      '<div class="cl-tools"><input id="clFilter" placeholder="상호 · 사업자번호 · 코드 검색" aria-label="거래처 찾기" value="' + esc(clientMain.q || "") + '">' +
      '<label class="muted"><input type="checkbox" id="clGone"' + (showGone ? " checked" : "") + "> 수임해지 포함</label>" +
      '<a class="btn" href="#/clients/new">+ 새 거래처</a></div>' +
      '<div class="cl-table-wrap"><table class="cl-table"><thead><tr>' + cols.map(function (c) { return "<th>" + c[1] + "</th>"; }).join("") + '</tr></thead><tbody id="clBody"></tbody></table></div>' +
      '<details class="card cl-admin"><summary><b>백업 · 내 항목</b> <span class="muted">고친 내용은 이 PC 브라우저에만 저장돼요</span></summary>' +
      '<div class="ask-row" style="margin-top:12px"><button class="btn ghost" type="button" id="cxExport">백업 파일 내려받기</button><label class="btn ghost" for="cxImport">백업 파일 불러오기</label><input type="file" id="cxImport" accept=".json" hidden><span class="muted" id="cfMsg" role="status"></span></div>' +
      '<div class="cl-add"><input id="cfName" placeholder="거래처마다 둘 내 항목 (예: 홈택스 아이디 메모)" aria-label="새 항목 이름"><select id="cfType" aria-label="항목 종류"><option value="text">글자</option><option value="check">체크</option></select><button class="btn ghost" type="button" id="cfAdd">항목 추가</button></div>' +
      (x.fields.length ? '<ul class="cl-fields">' + x.fields.map(function (f) { return '<li><input value="' + esc(f.name) + '" data-ren="' + esc(f.id) + '" aria-label="항목 이름"> <span class="muted">' + (f.type === "check" ? "체크" : "글자") + '</span> <button class="btn ghost" type="button" data-delf="' + esc(f.id) + '">지우기</button></li>'; }).join("") + "</ul>" : "") +
      '<p class="muted">주민등록번호·비밀번호 같은 항목은 만들 수 없어요. 브라우저 기록을 지우면 사라질 수 있으니 가끔 백업 파일을 내려받아 두세요.</p></details>';
    function drawTable() {
      var q = String(document.getElementById("clFilter").value || "").toLowerCase().replace(/-/g, "");
      clientMain.q = document.getElementById("clFilter").value;
      var rows = shown.filter(function (c) { return !q || [c.name, c.bizno, c.code, c.ceo].join(" ").toLowerCase().replace(/-/g, "").indexOf(q) !== -1; });
      document.getElementById("clBody").innerHTML = rows.map(function (c) {
        return "<tr" + (c.status === "수임해지" ? ' class="gone"' : "") + ">" + cols.map(function (k) {
          var v = cell(c, k[0]);
          if (k[0] === "name") return '<td class="nm"><a href="#/clients/' + encodeURIComponent(c.id) + '">' + esc(v) + "</a></td>";
          return "<td>" + esc(v) + "</td>";
        }).join("") + "</tr>";
      }).join("") || '<tr><td colspan="' + cols.length + '" class="muted">맞는 거래처가 없어요.</td></tr>';
    }
    drawTable();
    document.getElementById("clFilter").oninput = drawTable;
    document.getElementById("clGone").onchange = function () { clientMain.showGone = this.checked; clientMain(); };
    app.querySelectorAll("[data-task]").forEach(function (cb) {
      cb.onchange = function () {
        var y = cxLoad(), d = y.done[cb.dataset.task] = y.done[cb.dataset.task] || {};
        if (cb.checked) d[cb.dataset.cid] = true; else delete d[cb.dataset.cid];
        cxSave(y); var open = cb.dataset.task; clientMain();
        var sec = document.getElementById("task-" + open); if (sec) { sec.querySelector("details").open = true; }
      };
    });
    app.querySelectorAll(".dl-chip").forEach(function (a) {
      a.onclick = function (e) { e.preventDefault(); var s = document.getElementById(a.getAttribute("href").slice(1)); if (s) { s.scrollIntoView({ block: "center" }); s.querySelector("details").open = true; s.classList.add("flash"); } };
    });
    var adm = app.querySelector(".cl-admin");
    adm.addEventListener("click", function (e) {
      var y = cxLoad(), msg = document.getElementById("cfMsg");
      if (e.target.id === "cfAdd") {
        var name = document.getElementById("cfName").value.trim();
        if (!name) return;
        if (SECRET_RE.test(name)) { msg.textContent = "주민번호·비밀번호는 거래처 상세 화면의 '🔒 보안 정보'(잠금 칸)에 넣어 주세요."; return; }
        y.fields.push({ id: "f" + Date.now().toString(36), name: name, type: document.getElementById("cfType").value });
        cxSave(y); clientMain(); app.querySelector(".cl-admin").open = true;
      }
      var del = e.target.closest("[data-delf]");
      if (del) {
        if (del.dataset.step !== "1") { del.dataset.step = "1"; del.textContent = "모든 거래처 값도 지워요. 정말?"; return; }
        y.fields = y.fields.filter(function (f) { return f.id !== del.dataset.delf; });
        Object.keys(y.values).forEach(function (k) { delete y.values[k][del.dataset.delf]; if (y.values[k].custom) delete y.values[k].custom[del.dataset.delf]; });
        cxSave(y); clientMain(); app.querySelector(".cl-admin").open = true;
      }
      if (e.target.id === "cxExport") {
        /* 내보내는 사본에만 "_bizno"(사업자번호)를 붙인다 — 다른 프로그램(홈택스 수집)이 번호로 거래처를 맞추도록. 저장된 값은 그대로. */
        var ex = JSON.parse(JSON.stringify(y));
        allClients().forEach(function (c) { var n = String(c.bizno || "").replace(/\D/g, ""); if (n.length === 10) { ex.values[c.id] = ex.values[c.id] || {}; ex.values[c.id]._bizno = n; } });
        var blob = new Blob([JSON.stringify(ex, null, 1)], { type: "application/json" }), a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = "거래처_추가정보_" + ymd(new Date()) + ".json"; a.click();
      }
    });
    adm.addEventListener("change", function (e) {
      var y = cxLoad(), msg = document.getElementById("cfMsg");
      if (e.target.dataset && e.target.dataset.ren) {
        var nm = e.target.value.trim();
        if (!nm || SECRET_RE.test(nm)) { msg.textContent = "그 이름으로는 바꿀 수 없어요."; return; }
        y.fields.forEach(function (f) { if (f.id === e.target.dataset.ren) f.name = nm; });
        cxSave(y); msg.textContent = "바꿨어요.";
      }
      if (e.target.id === "cxImport" && e.target.files[0]) {
        var rd = new FileReader();
        rd.onload = function () {
          try { var z = JSON.parse(rd.result); if (!z || typeof z.values !== "object") throw 0; cxSave(z); clientMain(); }
          catch (err) { msg.textContent = "백업 파일을 읽지 못했어요. 곳간에서 내려받은 .json 파일인지 확인해 주세요."; }
        };
        rd.readAsText(e.target.files[0]);
      }
    });
  }

  /* 🔒 보안 정보(금고): 주민등록번호·홈택스·사이트 계정을 금고 비밀번호로 암호화(AES-GCM, PBKDF2)해서 clients-extra.vault 에 저장.
     금고 비밀번호는 어디에도 저장하지 않고, 연 동안만 메모리에 열쇠를 두며 10분 동안 안 쓰면 다시 잠가요.
     비밀번호를 잊으면 아무도 풀 수 없어요(복구 불가). 백업 .json 에도 암호화된 채로 들어가요. */
  var VKEY = null, vTimer = null, VAULT_IDLE = 10 * 60 * 1000;
  function vb64e(buf) { var s = "", a = new Uint8Array(buf); for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
  function vb64d(t) { var s = atob(t), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  function vDerive(pw, salt, iter) {
    return crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]).then(function (base) {
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    });
  }
  function vEnc(key, obj) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, new TextEncoder().encode(JSON.stringify(obj))).then(function (ct) { return { iv: vb64e(iv), ct: vb64e(ct) }; });
  }
  function vDec(key, box) {
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: vb64d(box.iv) }, key, vb64d(box.ct)).then(function (pt) { return JSON.parse(new TextDecoder().decode(pt)); });
  }
  function vTouch() { clearTimeout(vTimer); vTimer = setTimeout(vLock, VAULT_IDLE); }
  function vLock() { VKEY = null; clearTimeout(vTimer); var b = document.getElementById("vaultBox"); if (b) vaultRender(b.dataset.cid); }
  window.addEventListener("hashchange", function () { if (VKEY) vTouch(); });

  function vaultRender(cid) {
    var box = document.getElementById("vaultBox"); if (!box) return;
    box.dataset.cid = cid;
    var x = cxLoad(), V = x.vault;
    if (!(window.crypto && crypto.subtle)) { box.innerHTML = '<p class="muted">이 브라우저에서는 잠금 기능을 쓸 수 없어요. 크롬이나 엣지로 열어 주세요.</p>'; return; }
    if (!V) {
      box.innerHTML = '<div class="vault-lock"><p class="muted">처음 한 번 <b>금고 비밀번호</b>를 정해요. 이 비밀번호를 잊으면 보안 정보는 <b>아무도 다시 볼 수 없어요</b>(곳간도 저도 못 풀어요). 홈택스 비밀번호와는 다른 것으로 정해 주세요.</p>' +
        '<div class="vault-row"><input type="password" id="vNew1" placeholder="금고 비밀번호 (8자 이상)" autocomplete="new-password"><input type="password" id="vNew2" placeholder="한 번 더" autocomplete="new-password">' +
        '<button class="btn sm" type="button" id="vMake">금고 만들기</button></div><span class="muted" id="vMsg" role="status"></span></div>';
      document.getElementById("vMake").onclick = function () {
        var a = document.getElementById("vNew1").value, b = document.getElementById("vNew2").value, m = document.getElementById("vMsg");
        if (a.length < 8) { m.textContent = "8자 이상으로 정해 주세요."; return; }
        if (a !== b) { m.textContent = "두 칸이 달라요."; return; }
        var salt = crypto.getRandomValues(new Uint8Array(16)), iter = 310000;
        m.textContent = "만드는 중…";
        vDerive(a, salt, iter).then(function (k) {
          return vEnc(k, "gotgan-vault-ok").then(function (chk) {
            var y = cxLoad(); y.vault = { v: 1, salt: vb64e(salt), iter: iter, chk: chk, data: {} }; cxSave(y); VKEY = k; vTouch(); vaultRender(cid);
          });
        });
      };
      return;
    }
    if (!VKEY) {
      box.innerHTML = '<div class="vault-lock"><div class="vault-row"><input type="password" id="vPw" placeholder="금고 비밀번호" autocomplete="current-password">' +
        '<button class="btn sm" type="button" id="vOpen">열기</button></div><span class="muted" id="vMsg" role="status">' + (V.data[cid] ? "저장된 보안 정보가 있어요." : "아직 저장된 보안 정보가 없어요.") + "</span></div>";
      var open = function () {
        var m = document.getElementById("vMsg"); m.textContent = "여는 중…";
        vDerive(document.getElementById("vPw").value, vb64d(V.salt), V.iter).then(function (k) {
          return vDec(k, V.chk).then(function () { VKEY = k; vTouch(); vaultRender(cid); });
        }).catch(function () { m.textContent = "비밀번호가 맞지 않아요."; });
      };
      document.getElementById("vOpen").onclick = open;
      document.getElementById("vPw").onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); open(); } };
      return;
    }
    vTouch();
    (V.data[cid] ? vDec(VKEY, V.data[cid]) : Promise.resolve({})).then(function (d) {
      d = d || {}; var sites = (d.sites || []).concat([{}]);
      function sec(id, label, v, secret, ph) {
        return '<label class="ce-f"><span>' + label + '</span><span class="vault-in"><input id="' + id + '" ' + (secret ? 'type="password" ' : "") + 'value="' + esc(v || "") + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : "") + ' autocomplete="off">' +
          (secret ? '<button class="btn ghost sm" type="button" data-vshow>보기</button>' : "") + '<button class="btn ghost sm" type="button" data-vcopy>복사</button></span></label>';
      }
      function siteRow(s) {
        return '<div class="vault-site"><input data-s="name" value="' + esc(s.name || "") + '" placeholder="사이트 (예: 4대보험 EDI)"><input data-s="id" value="' + esc(s.id || "") + '" placeholder="아이디" autocomplete="off">' +
          '<span class="vault-in"><input data-s="pw" type="password" value="' + esc(s.pw || "") + '" placeholder="비밀번호" autocomplete="off"><button class="btn ghost sm" type="button" data-vshow>보기</button><button class="btn ghost sm" type="button" data-vcopy>복사</button></span></div>';
      }
      box.innerHTML = '<div class="vault-open"><div class="ce-grid">' +
        sec("v_rrn", "대표자 주민등록번호", d.rrn, true, "000000-0000000") + sec("v_htid", "홈택스 아이디", d.htid) + sec("v_htpw", "홈택스 비밀번호", d.htpw, true) +
        '</div><div class="ce-f" style="margin-top:10px"><span>그 밖의 사이트 계정</span><div id="vSites">' + sites.map(siteRow).join("") + '</div><button class="btn ghost sm" type="button" id="vAddSite">+ 사이트 추가</button></div>' +
        '<label class="ce-f" style="margin-top:10px"><span>보안 메모</span><textarea id="v_memo" rows="2">' + esc(d.memo || "") + "</textarea></label>" +
        '<p class="muted vault-note">열려 있어요. 아래 \'저장\'을 누르면 잠긴 채로 저장돼요. 10분 동안 안 쓰면 저절로 잠겨요. <button class="btn ghost sm" type="button" id="vLockBtn">지금 잠그기</button></p></div>';
      document.getElementById("vAddSite").onclick = function () { document.getElementById("vSites").insertAdjacentHTML("beforeend", siteRow({})); vTouch(); };
      document.getElementById("vLockBtn").onclick = vLock;
      box.onclick = function (e) {
        var t = e.target; vTouch();
        if (t.hasAttribute("data-vshow")) { var i = t.parentNode.querySelector("input"); var hid = i.type === "password"; i.type = hid ? "text" : "password"; t.textContent = hid ? "숨기기" : "보기"; }
        if (t.hasAttribute("data-vcopy")) {
          var v = t.parentNode.querySelector("input").value; if (!v) return;
          (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { t.textContent = "복사됨"; setTimeout(function () { t.textContent = "복사"; }, 1500); }, function () { t.textContent = "복사 안 됨"; });
        }
      };
    }).catch(function () { box.innerHTML = '<p class="muted">보안 정보를 풀지 못했어요. 다른 금고(백업)에서 불러온 것인지 확인해 주세요.</p>'; });
  }
  /* 저장할 때: 잠겨 있으면 undefined(그대로 둠), 열려 있고 다 비면 null(지움), 아니면 암호화한 상자 */
  function vaultCollect(cid) {
    if (!VKEY || !document.getElementById("v_rrn")) return Promise.resolve(undefined);
    var g = function (id) { return document.getElementById(id).value.trim(); };
    var d = { rrn: g("v_rrn"), htid: g("v_htid"), htpw: document.getElementById("v_htpw").value, memo: g("v_memo"), sites: [] };
    document.querySelectorAll("#vSites .vault-site").forEach(function (r) {
      var s = {}; r.querySelectorAll("[data-s]").forEach(function (i) { if (i.value.trim()) s[i.dataset.s] = i.dataset.s === "pw" ? i.value : i.value.trim(); });
      if (s.name || s.id || s.pw) d.sites.push(s);
    });
    if (!d.rrn && !d.htid && !d.htpw && !d.memo && !d.sites.length) return Promise.resolve(null);
    return vEnc(VKEY, d);
  }

  function clientEdit(id) {
    var x = cxLoad(), isNew = id === "new";
    var c = isNew ? { id: "n" + Date.now().toString(36), name: "", type: "법인", status: "수임중", kind: "기장", vat: "과세", wht: "월", fy: "12", pay: "", ins: {}, mgr: {}, custom: {}, _base: false, _orig: {} }
      : allClients().filter(function (y) { return y.id === id; })[0];
    if (!c) { app.innerHTML = '<p>거래처를 찾지 못했어요. <a href="#/clients">거래처 현황으로</a></p>'; return; }
    function sel(name, opts, v) { return '<select id="ce_' + name + '">' + opts.map(function (o) { return "<option" + (String(o) === String(v || "") ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select>"; }
    function inp(name, v, ph) { return '<input id="ce_' + name + '" value="' + esc(v || "") + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : "") + ">"; }
    function f(label, ctl, hint) { return '<label class="ce-f"><span>' + label + "</span>" + ctl + (hint ? '<small class="muted">' + hint + "</small>" : "") + "</label>"; }
    var mgrNames = {}; allClients().forEach(function (y) { Object.keys(y.mgr || {}).forEach(function (k) { if (y.mgr[k]) mgrNames[y.mgr[k]] = 1; }); });
    var months = []; for (var i = 1; i <= 12; i++) months.push(String(i));
    app.innerHTML = '<div class="crumbs"><a href="#/clients">거래처 현황</a> › ' + (isNew ? "새 거래처" : "거래처 수정") + "</div>" +
      '<h1 class="page-title">' + (isNew ? "새 거래처" : "거래처 수정 · " + esc(c.name)) + "</h1>" +
      '<form class="card ce" id="ceForm" autocomplete="off">' +
      '<h3>기본정보</h3><div class="ce-grid">' +
      f("회사 코드", inp("code", c.code)) + f("수임상태", sel("status", ["수임중", "수임해지"], c.status)) + f("수임구분", sel("kind", ["기장", "신고대리", "조정"], c.kind)) +
      f("사업자등록번호", inp("bizno", c.bizno, "000-00-00000")) + f("상호", inp("name", c.name)) +
      f("법인·개인", sel("type", ["법인", "개인"], c.type)) + f("과세유형", sel("vat", ["", "과세", "간이", "면세"], c.vat), "부가세 신고 대상 판정에 써요") +
      f("대표자", inp("ceo", c.ceo)) + f("업태", inp("biz", c.biz)) + f("종목", inp("item", c.item)) + f("관할서", inp("office", c.office)) +
      f("원천세 신고유형", sel("wht", ["", "월", "반기", "해당없음"], c.wht)) + f("급여일", inp("payday", c.payday, "예: 당월 말일")) +
      f("결산월", sel("fy", months, c.fy || "12"), "법인은 보통 12월") + f("급여 작업 대상", sel("pay", ["", "예", "아니오"], c.pay), "예면 급여 작업·간이지급명세서 대상") +
      f("전화", inp("tel", c.tel)) + f("전자세금계산서 이메일", inp("email", c.email)) + f("사업장 주소", inp("addr", c.addr)) +
      "</div><h3>4대보험 관리번호</h3><div class=\"ce-grid two\">" +
      INS_FIELDS.map(function (k) {
        var vals = (c.ins[k[0]] || []).concat([""]);
        return '<div class="ce-f"><span>' + k[1] + ' 관리번호</span><div class="ins" data-ins="' + k[0] + '">' + vals.map(function (v) { return '<input value="' + esc(v) + '" placeholder="사업자번호-0">'; }).join("") +
          '</div><button class="btn ghost sm" type="button" data-addins="' + k[0] + '">+ 추가</button><small class="muted">지점·공장·건설현장은 번호가 따로 있어요. 빈 줄은 저장하지 않아요.</small></div>';
      }).join("") +
      '</div><h3>담당자</h3><datalist id="mgrList">' + Object.keys(mgrNames).map(function (n) { return '<option value="' + esc(n) + '">'; }).join("") + '<option value="해당없음"></datalist><div class="ce-grid">' +
      MGR_FIELDS.map(function (k) { return f(k[1], '<input id="ce_mgr_' + k[0] + '" list="mgrList" value="' + esc(c.mgr[k[0]] || "") + '">'); }).join("") +
      "</div>" +
      (x.fields.length ? "<h3>내 항목</h3><div class=\"ce-grid\">" + x.fields.map(function (fl) {
        var v = c.custom[fl.id];
        return fl.type === "check" ? f(esc(fl.name), '<input type="checkbox" id="ce_cf_' + fl.id + '"' + (v === true ? " checked" : "") + ">") : f(esc(fl.name), '<input id="ce_cf_' + fl.id + '" value="' + esc(v || "") + '">');
      }).join("") + "</div>" : "") +
      '<h3>🔒 보안 정보 <span class="muted" style="font-size:13px;font-weight:500">금고 비밀번호로 잠가서 저장해요</span></h3><div id="vaultBox"></div>' +
      '<div class="ce-actions"><a class="btn ghost" href="#/clients">취소</a><button class="btn" type="submit">저장</button>' +
      (!isNew && !c._base ? '<button class="btn ghost danger" type="button" id="ceDel">이 거래처 지우기</button>' : "") +
      '<span class="muted" id="ceMsg" role="status"></span></div></form>' +
      '<p class="muted">수임이 끝난 거래처는 수임상태를 \'수임해지\'로 바꾸면 목록과 신고 현황에서 빠져요(지우지 않아요).</p>';
    app.querySelectorAll("[data-addins]").forEach(function (b) {
      b.onclick = function () { var box = app.querySelector('[data-ins="' + b.dataset.addins + '"]'), i2 = document.createElement("input"); i2.placeholder = "사업자번호-0"; box.appendChild(i2); i2.focus(); };
    });
    var del = document.getElementById("ceDel");
    if (del) del.onclick = function () {
      if (del.dataset.step !== "1") { del.dataset.step = "1"; del.textContent = "정말 지울까요?"; return; }
      var y = cxLoad(); y.added = y.added.filter(function (a) { return a.id !== c.id; }); delete y.values[c.id]; if (y.vault) delete y.vault.data[c.id]; cxSave(y); location.hash = "#/clients";
    };
    document.getElementById("ceForm").onsubmit = function (e) {
      e.preventDefault();
      var y = cxLoad(), g = function (n) { var el = document.getElementById("ce_" + n); return el ? el.value.trim() : ""; };
      var d = { code: g("code"), status: g("status"), kind: g("kind"), bizno: g("bizno"), name: g("name"), type: g("type"), vat: g("vat"), ceo: g("ceo"), biz: g("biz"), item: g("item"),
        office: g("office"), wht: g("wht"), payday: g("payday"), fy: g("fy"), pay: g("pay"), tel: g("tel"), email: g("email"), addr: g("addr"), ins: {}, mgr: {}, custom: {} };
      if (!d.name) { document.getElementById("ceMsg").textContent = "상호를 적어 주세요."; return; }
      INS_FIELDS.forEach(function (k) { d.ins[k[0]] = Array.prototype.map.call(app.querySelectorAll('[data-ins="' + k[0] + '"] input'), function (i3) { return i3.value.trim(); }).filter(Boolean); });
      MGR_FIELDS.forEach(function (k) { var v = g("mgr_" + k[0]); if (v) d.mgr[k[0]] = v; });
      y.fields.forEach(function (fl) { var el = document.getElementById("ce_cf_" + fl.id); if (!el) return; if (fl.type === "check") { if (el.checked) d.custom[fl.id] = true; } else if (el.value.trim()) d.custom[fl.id] = el.value.trim(); });
      if (c._base) {  /* 위하고 원본과 같은 값은 저장하지 않아요 */
        var o = c._orig, ov = {};
        Object.keys(d).forEach(function (k) { if (k === "ins" || k === "mgr" || k === "custom") ov[k] = d[k]; else if (String(d[k] || "") !== String(o[k] || "")) ov[k] = d[k]; });
        y.values[c.id] = ov;
      } else {
        d.id = c.id;
        y.added = y.added.filter(function (a) { return a.id !== c.id; }).concat([d]);
      }
      vaultCollect(c.id).then(function (box) { if (box) y.vault.data[c.id] = box; else if (box === null && y.vault) delete y.vault.data[c.id]; cxSave(y); location.hash = "#/clients"; })
        .catch(function () { document.getElementById("ceMsg").textContent = "보안 정보를 저장하지 못했어요. 다시 눌러 주세요."; });
    };
    vaultRender(c.id);
  }


  /* ---------- 급여 및 4대보험 계산기 ----------
     입력한 숫자는 저장하지 않고 이 화면에서만 계산해요(요율 고친 값만 이 브라우저에 기억).
     요율 기본값은 2026년 기준이에요. 해마다 바뀌니 '요율' 칸에서 고칠 수 있게 했어요.
     소득세는 근로소득 간이세액표를 만드는 산식(소득세법 시행령 별표2)을 흉내 낸 근사치라 표와 조금 다를 수 있어요.
     정확한 금액이 필요하면 간이세액표 금액을 직접 넣어요. */
  var PR_KEY = "payroll-rates";
  var PR_DEF = {
    np: 9.5, npMin: 400000, npMax: 6370000,   /* 국민연금 9.5%(근로자·회사 반반), 기준소득월액 하한·상한 (2025.7~2026.6) */
    hi: 7.19, ltc: 13.14,                      /* 건강보험 7.19%(반반), 장기요양 = 건강보험료 × 13.14% */
    ei: 0.9, eiCo: 0.25,                       /* 고용보험 실업급여 근로자·회사 각 0.9%, 회사만 고용안정·직능 0.25%(150인 미만) */
    ia: 0,                                     /* 산재보험: 업종별 요율, 회사만 */
    minWage: 10320                             /* 2026년 최저임금(시급) */
  };
  function prRates() { var r = {}; try { r = JSON.parse(store(PR_KEY) || "{}") || {}; } catch (e) {} var o = {}; Object.keys(PR_DEF).forEach(function (k) { o[k] = typeof r[k] === "number" ? r[k] : PR_DEF[k]; }); return o; }
  function won(n) { return (Math.round(n) || 0).toLocaleString("ko-KR") + "원"; }
  function cut10(n) { return Math.floor(n / 10) * 10; }
  function num(id) { var el = document.getElementById(id); if (!el) return 0; var v = parseFloat(String(el.value).replace(/[^0-9.\-]/g, "")); return isNaN(v) ? 0 : v; }

  /* 4대보험: 비과세를 뺀 보수월액 기준 */
  function prInsure(base, R) {
    var npBase = Math.min(Math.max(Math.floor(base / 1000) * 1000, R.npMin), R.npMax);
    if (base <= 0) npBase = 0;
    var np = cut10(npBase * R.np / 200);
    var hi = cut10(base * R.hi / 200);
    var ltc = cut10(hi * R.ltc / 100);
    var ei = cut10(base * R.ei / 100);
    return {
      emp: { np: np, hi: hi, ltc: ltc, ei: ei, total: np + hi + ltc + ei },
      co: { np: np, hi: hi, ltc: ltc, ei: cut10(base * (R.ei + R.eiCo) / 100), ia: cut10(base * R.ia / 100) },
      npBase: npBase
    };
  }
  /* 근로소득세(월) 근사: 간이세액표 작성 산식 */
  function prIncomeTax(monthTaxable, npMonth, family, kids) {
    var g = monthTaxable * 12; if (g <= 0) return 0;
    var ded = g <= 5e6 ? g * 0.7 : g <= 15e6 ? 3.5e6 + (g - 5e6) * 0.4 : g <= 45e6 ? 7.5e6 + (g - 15e6) * 0.15 : g <= 1e8 ? 12e6 + (g - 45e6) * 0.05 : Math.min(14.75e6 + (g - 1e8) * 0.02, 2e7);
    var inc = g - ded;
    var special;  /* 특별소득공제 등(간이세액표 산식) */
    var b = family >= 2 ? 3.6e6 : 3.1e6;
    if (g <= 3e7) special = b + g * 0.04;
    else if (g <= 4.5e7) special = b + g * 0.04 - (g - 3e7) * 0.05;
    else if (g <= 7e7) special = b + g * (family >= 2 ? 0.02 : 0.015);
    else if (g <= 1.2e8) special = b + g * 0.005;
    else special = 0;
    var base = Math.max(inc - 1.5e6 * Math.max(family, 1) - npMonth * 12 - special, 0);
    var br = [[1.4e7, 0.06, 0], [5e7, 0.15, 1.26e6], [8.8e7, 0.24, 5.76e6], [1.5e8, 0.35, 15.44e6], [3e8, 0.38, 19.94e6], [5e8, 0.40, 25.94e6], [1e9, 0.42, 35.94e6], [Infinity, 0.45, 65.94e6]];
    var tax = 0; for (var i = 0; i < br.length; i++) { if (base <= br[i][0]) { tax = base * br[i][1] - br[i][2]; break; } }
    var cr = tax <= 1.3e6 ? tax * 0.55 : 715000 + (tax - 1.3e6) * 0.3;
    var lim = g <= 3.3e7 ? 740000 : g <= 7e7 ? Math.max(740000 - (g - 3.3e7) * 0.008, 660000) : g <= 1.2e8 ? Math.max(660000 - (g - 7e7) / 2, 500000) : Math.max(500000 - (g - 1.2e8) / 2, 200000);
    tax = Math.max(tax - Math.min(cr, lim), 0);
    var kc = kids <= 0 ? 0 : kids === 1 ? 250000 : kids === 2 ? 550000 : 550000 + (kids - 2) * 400000;  /* 자녀세액공제(8세 이상 20세 이하) */
    tax = Math.max(tax - kc, 0);
    return cut10(tax / 12);
  }
  /* 간이세액표(data/ganyi.js, 국세청 엑셀을 그대로 옮긴 표). 있으면 표 금액, 없으면 위 근사식 */
  function loadGanyi(cb) {
    if (window.GANYI || loadGanyi.failed) return cb();
    var s = document.createElement("script"); s.src = "data/ganyi.js";
    s.onload = function () { cb(); }; s.onerror = function () { loadGanyi.failed = true; cb(); };
    document.head.appendChild(s);
  }
  function ganyiTax(taxable, family) {  /* 자녀 공제 전 표 금액 */
    var G = window.GANYI, k = taxable / 1000, col = Math.min(Math.max(family, 1), 11) + 1;
    function at(c) {
      if (k < G.rows[0][0]) return 0;
      if (k <= 10000) {
        if (k >= 10000) return G.top[c - 2];
        for (var i = 0; i < G.rows.length; i++) if (k >= G.rows[i][0] && k < G.rows[i][1]) return G.rows[i][c];
        return 0;
      }
      var t = G.top[c - 2], w = taxable;
      if (k <= 14000) return t + (w - 1e7) * 0.98 * 0.35 + 25000;
      if (k <= 28000) return t + 1397000 + (w - 1.4e7) * 0.98 * 0.38;
      if (k <= 30000) return t + 6610600 + (w - 2.8e7) * 0.98 * 0.40;
      if (k <= 45000) return t + 7394600 + (w - 3e7) * 0.40;
      if (k <= 87000) return t + 13394600 + (w - 4.5e7) * 0.42;
      return t + 31034600 + (w - 8.7e7) * 0.45;
    }
    var v = at(col);
    if (family > 11) v = v - (at(11) - at(12)) * (family - 11);  /* 11명 초과: 별표2 비고 4 */
    return Math.max(Math.floor(v), 0);
  }
  function ganyiKids(kids) { return kids <= 0 ? 0 : kids === 1 ? 20830 : kids === 2 ? 45830 : 45830 + (kids - 2) * 33330; }  /* 별표2 비고 3 */
  /* 세전 월급 → 세후 */
  function prNet(gross, o, R) {
    var nt = Math.min(o.meal, 200000) + Math.min(o.car, 200000) + o.etcNt;
    nt = Math.min(nt, gross);
    var taxable = gross - nt;
    var ins = prInsure(taxable, R);
    var it;
    if (o.manualTax > 0) it = o.manualTax;
    else if (window.GANYI) it = cut10(Math.max(ganyiTax(taxable, o.family) - ganyiKids(o.kids), 0) * o.ratio / 100);
    else it = cut10(prIncomeTax(taxable, ins.emp.np, o.family, o.kids) * o.ratio / 100);
    var lt = cut10(it / 10);
    return { gross: gross, nt: nt, taxable: taxable, ins: ins, it: it, lt: lt, net: gross - ins.emp.total - it - lt };
  }
  function prGrossFor(target, o, R) {  /* 세후 목표액 → 세전(이분 탐색) */
    var lo = target, hi = target * 2 + 1e6;
    for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2; if (prNet(mid, o, R).net < target) lo = mid; else hi = mid; }
    var g = Math.ceil(hi / 10) * 10;
    while (prNet(g - 10, o, R).net >= target) g -= 10;
    return g;
  }

  /* ---------- 건강보험 퇴직정산 ----------
     공단 EDI '건강보험 고지내역' 엑셀(4대보험 인별 고지내역 파일의 '건강보험' 시트 포함)을 이 브라우저에서만 읽어요.
     파일은 어디에도 보내거나 저장하지 않고, 주민등록번호 칸은 읽지도 보여 주지도 않아요. 이름(같은 이름이면 증번호 끝 4자리)으로 사람을 골라요. */
  var HI_COLS = [["hi", "건강보험"], ["ltc", "장기요양"]];
  function hiState() { return viewPayroll.hiS || (viewPayroll.hiS = { year: new Date().getFullYear(), out: 12, people: {}, pick: "", grid: null, adj: { hi: 0, ltc: 0 }, rest: { hi: 0, ltc: 0 } }); }
  function hiEmpty() { var g = {}; HI_COLS.forEach(function (c) { g[c[0]] = []; for (var m = 0; m < 12; m++) g[c[0]].push([0, 0, 0, 0]); }); return g; }  /* [고지(산출), 정산(당해), 연말정산(전년), 연말정산(전전년)] */
  function loadXlsx(cb) {
    if (window.XLSX) return cb(true);
    var s = document.createElement("script"); s.src = "vendor/xlsx.full.min.js";
    s.onload = function () { cb(true); }; s.onerror = function () { cb(false); }; document.head.appendChild(s);
  }
  function hiReadFiles(files, done) {
    var rows = [], left = files.length;
    if (!left) return done(rows);
    Array.prototype.forEach.call(files, function (file) {
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var wb = XLSX.read(new Uint8Array(rd.result), { type: "array" });
          wb.SheetNames.forEach(function (sn) {
            var aoa = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: "" });
            for (var h = 0; h < Math.min(aoa.length, 6); h++) {
              var head = aoa[h].map(function (x) { return String(x).replace(/\s/g, ""); });
              var ix = function (n) { return head.indexOf(n); };
              if (ix("고지년월") < 0 || ix("산출보험료") < 0 || ix("요양산출보험료") < 0) continue;
              var I = { ym: ix("고지년월"), no: ix("증번호"), name: ix("성명"), base: ix("산출보험료"), adj: ix("정산금액"), from: ix("시작월"), ye: ix("연말정산"),
                lbase: ix("요양산출보험료"), ladj: ix("요양정산보험료"), lfrom: ix("요양시작월"), lye: ix("요양연말정산보험료"), lost: ix("상실일") };
              for (var r = h + 1; r < aoa.length; r++) {
                var a = aoa[r], ym = String(a[I.ym]).replace(/\D/g, "");
                if (ym.length < 6 || !a[I.name]) continue;
                var n = function (k) { var v = I[k] < 0 ? 0 : parseFloat(String(a[I[k]]).replace(/[^0-9.\-]/g, "")); return isNaN(v) ? 0 : v; };
                rows.push({ y: +ym.slice(0, 4), m: +ym.slice(4, 6), name: String(a[I.name]).trim(), no: String(I.no < 0 ? "" : a[I.no]).replace(/\D/g, "").slice(-4),
                  base: n("base"), adj: n("adj"), from: String(I.from < 0 ? "" : a[I.from]).replace(/\D/g, "").slice(0, 4), ye: n("ye"),
                  lbase: n("lbase"), ladj: n("ladj"), lfrom: String(I.lfrom < 0 ? "" : a[I.lfrom]).replace(/\D/g, "").slice(0, 4), lye: n("lye"),
                  lost: String(I.lost < 0 ? "" : a[I.lost]).replace(/\D/g, "") });
              }
              break;
            }
          });
        } catch (e) {}
        if (--left === 0) done(rows);
      };
      rd.readAsArrayBuffer(file);
    });
  }
  function hiFill(S, rows) {  /* 고른 사람의 행을 월별 칸에 채워요 */
    var g = hiEmpty(), Y = S.year;
    rows.forEach(function (r) {
      if (r.y !== Y) return;
      var i = r.m - 1;
      [["hi", r.base, r.adj, r.from, r.ye], ["ltc", r.lbase, r.ladj, r.lfrom, r.lye]].forEach(function (k) {
        var c = g[k[0]][i]; c[0] += k[1];
        var fy = +k[3] || Y;
        if (k[2]) { if (fy >= Y) c[1] += k[2]; else if (fy === Y - 1) c[2] += k[2]; else c[3] += k[2]; }
        if (k[4]) c[2] += k[4];  /* 연말정산 칸은 전년도분 */
      });
      if (r.lost && +r.lost.slice(0, 4) === Y) S.out = +r.lost.slice(4, 6);
    });
    S.grid = g;
  }
  function hiView(R) {
    var S = hiState(), Y = S.year, g = S.grid || hiEmpty();
    var hdr = ["고지내역", "정산(" + Y + ")", "연말정산(" + (Y - 1) + ")", "연말정산(" + (Y - 2) + ")"];
    var names = Object.keys(S.people);
    var tbl = '<div class="cl-table-wrap"><table class="cl-table hi-grid"><thead><tr><th rowspan="2">월</th>' + HI_COLS.map(function (c) { return '<th colspan="4" class="hi-' + c[0] + '">' + c[1] + "</th>"; }).join("") + "</tr><tr>" +
      HI_COLS.map(function (c) { return hdr.map(function (h) { return '<th class="hi-' + c[0] + '">' + h + "</th>"; }).join(""); }).join("") + "</tr></thead><tbody>";
    var sum = { hi: [0, 0, 0, 0], ltc: [0, 0, 0, 0] };
    for (var m = 0; m < 12; m++) {
      tbl += "<tr" + (m + 1 === S.out ? ' class="hi-out"' : "") + "><td>" + (m + 1) + "월</td>";
      HI_COLS.forEach(function (c) { for (var j = 0; j < 4; j++) { var v = g[c[0]][m][j]; sum[c[0]][j] += v; tbl += '<td><input class="hi-in" data-k="' + c[0] + '" data-m="' + m + '" data-j="' + j + '" value="' + (v ? v.toLocaleString("ko-KR") : "") + '" inputmode="numeric" aria-label="' + (m + 1) + "월 " + c[1] + " " + hdr[j] + '"></td>'; } });
      tbl += "</tr>";
    }
    tbl += '<tr class="pr-tot"><td>합계</td>' + HI_COLS.map(function (c) { return sum[c[0]].map(function (v) { return "<td>" + won(v) + "</td>"; }).join(""); }).join("") + "</tr></tbody></table></div>";
    var paid = {}, outBill = {}, need = {}, apply = {};
    HI_COLS.forEach(function (c) {
      var k = c[0]; paid[k] = sum[k].reduce(function (a, b) { return a + b; }, 0);
      need[k] = paid[k] + (S.adj[k] || 0);
      outBill[k] = g[k][S.out - 1][0];
      apply[k] = outBill[k] + (S.adj[k] || 0) + (S.rest[k] || 0);
    });
    function inp(kind, k) { var v = S[kind][k]; return '<input class="hi-adj" data-kind="' + kind + '" data-k="' + k + '" value="' + (v ? v.toLocaleString("ko-KR") : "") + '" inputmode="numeric" placeholder="0">'; }
    function signed(v) { return v < 0 ? "(" + won(-v) + ")" : won(v); }
    return '<section class="card"><div class="ce-grid">' +
      '<label class="ce-f"><span>정산 연도</span><input id="hiYear" inputmode="numeric" value="' + Y + '"></label>' +
      '<label class="ce-f"><span>퇴사월</span><select id="hiOut">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (m) { return "<option" + (m === S.out ? " selected" : "") + ">" + m + "</option>"; }).join("") + "</select></label>" +
      '<label class="ce-f"><span>건강보험 고지내역 파일 (여러 개 가능)</span><input type="file" id="hiFiles" accept=".xlsx,.xls" multiple><small class="muted">달마다 받은 파일을 한꺼번에 골라도 돼요. 4대보험 인별 고지내역의 \'건강보험\' 시트도 읽어요.</small></label>' +
      (names.length ? '<label class="ce-f"><span>정산할 사람</span><select id="hiPick"><option value="">고르기</option>' + names.map(function (n) { return '<option value="' + esc(n) + '"' + (n === S.pick ? " selected" : "") + ">" + esc(n) + "</option>"; }).join("") + "</select><small class=\"muted\">이름이 같으면 증번호 끝 4자리로 나눠 보여요.</small></label>" : "") +
      '</div><p class="muted pr-note" id="hiMsg" role="status">파일은 이 PC 브라우저 안에서만 읽어요. 인터넷으로 보내지 않고, 주민등록번호 칸은 읽지 않아요. 창을 닫으면 사라져요.</p></section>' +
      '<section class="card"><p class="muted" style="margin-top:0">파일로 채운 뒤에도 모든 칸을 고칠 수 있어요. 환급·차감은 음수(-73490)로 넣어요. 퇴사월 줄은 노랗게 보여요.</p>' + tbl +
      '<div class="hi-bottom"><div><h3>납부 보험료 정산</h3><table class="cl-table pr-table"><thead><tr><th></th><th>건강보험</th><th>장기요양</th></tr></thead><tbody>' +
      "<tr><td>납부한 보험료<br><small class=\"muted\">월별 고지내역·정산 합계</small></td><td>" + won(paid.hi) + "</td><td>" + won(paid.ltc) + "</td></tr>" +
      "<tr><td>정산금액<br><small class=\"muted\">공단 퇴직정산 현황의 금액</small></td><td>" + inp("adj", "hi") + "</td><td>" + inp("adj", "ltc") + "</td></tr>" +
      '<tr class="pr-tot"><td>납부할 보험료</td><td>' + won(need.hi) + "</td><td>" + won(need.ltc) + "</td></tr></tbody></table></div>" +
      "<div><h3>퇴사월 최종 반영</h3><table class=\"cl-table pr-table\"><thead><tr><th></th><th>건강보험</th><th>장기요양</th></tr></thead><tbody>" +
      "<tr><td>" + Y + "/" + S.out + " 고지금액</td><td>" + won(outBill.hi) + "</td><td>" + won(outBill.ltc) + "</td></tr>" +
      "<tr><td>정산금</td><td>" + signed(S.adj.hi || 0) + "</td><td>" + signed(S.adj.ltc || 0) + "</td></tr>" +
      "<tr><td>잔여 분할금</td><td>" + inp("rest", "hi") + "</td><td>" + inp("rest", "ltc") + "</td></tr>" +
      '<tr class="pr-tot"><td>' + Y + "/" + S.out + " 적용할 금액</td><td>" + signed(apply.hi) + "</td><td>" + signed(apply.ltc) + "</td></tr></tbody></table>" +
      '<p class="muted pr-note">적용할 금액 = 퇴사월 고지금액 + 정산금 + 잔여 분할금. 퇴사월 급여에서 공제(음수면 돌려줌)할 건강·장기요양 보험료예요.</p></div></div>' + prPrintBtn() + "</section>";
  }
  function hiBind(R) {
    var S = hiState(), redraw = function () { var y = window.scrollY; app.querySelector("#hiBox").innerHTML = hiView(R); hiBind(R); window.scrollTo(0, y); };
    document.getElementById("hiYear").onchange = function () { S.year = parseInt(this.value, 10) || S.year; if (S.pick) hiFill(S, S.people[S.pick]); redraw(); };
    document.getElementById("hiOut").onchange = function () { S.out = +this.value; redraw(); };
    var pk = document.getElementById("hiPick");
    if (pk) pk.onchange = function () { S.pick = this.value; if (S.pick) hiFill(S, S.people[S.pick]); else S.grid = null; redraw(); };
    document.getElementById("hiFiles").onchange = function () {
      var files = this.files, msg = document.getElementById("hiMsg");
      msg.textContent = "읽는 중…";
      loadXlsx(function (ok) {
        if (!ok) { msg.textContent = "엑셀 읽기 도구를 불러오지 못했어요."; return; }
        hiReadFiles(files, function (rows) {
          if (!rows.length) { msg.textContent = "건강보험 고지내역 칸(고지년월·산출보험료·요양산출보험료)을 찾지 못했어요. 공단 EDI에서 받은 엑셀인지 확인해 주세요."; return; }
          var byName = {}, cnt = {};
          rows.forEach(function (r) { (cnt[r.name] = cnt[r.name] || {})[r.no] = 1; });
          rows.forEach(function (r) { var key = Object.keys(cnt[r.name]).length > 1 ? r.name + " (증번호 …" + r.no + ")" : r.name; (byName[key] = byName[key] || []).push(r); });
          S.people = byName; S.pick = ""; S.grid = null;
          var ys = rows.map(function (r) { return r.y; }); S.year = Math.max.apply(null, ys);
          redraw();
          document.getElementById("hiMsg").textContent = files.length + "개 파일에서 " + Object.keys(byName).length + "명을 찾았어요. 정산할 사람을 골라 주세요.";
        });
      });
    };
    app.querySelectorAll(".hi-in").forEach(function (i) {
      i.onchange = function () { if (!S.grid) S.grid = hiEmpty(); S.grid[i.dataset.k][+i.dataset.m][+i.dataset.j] = parseFloat(i.value.replace(/[^0-9.\-]/g, "")) || 0; redraw(); };
    });
    app.querySelectorAll(".hi-adj").forEach(function (i) {
      i.onchange = function () { S[i.dataset.kind][i.dataset.k] = parseFloat(i.value.replace(/[^0-9.\-]/g, "")) || 0; redraw(); };
    });
  }

  function prPrintBtn() { return '<div class="ce-actions pr-noprint"><button class="btn ghost sm" type="button" data-prprint>🖨 PDF로 저장 · 인쇄</button><span class="muted" style="font-size:13px">인쇄 창에서 \'PDF로 저장\'을 고르면 돼요.</span></div>'; }
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("[data-prprint]")) window.print(); });
  function viewPayroll() {
    var R = prRates(), tab = viewPayroll.tab || "net";
    if (tab === "n2g" || tab === "net") viewPayroll.mode = tab === "n2g" ? "n2g" : "g2n";
    var tabOn = tab; if (tab === "n2g") tab = "net";
    function f(label, id, v, hint, attrs) { return '<label class="ce-f"><span>' + label + '</span><input id="' + id + '" inputmode="decimal" value="' + esc(v) + '"' + (attrs || "") + ">" + (hint ? '<small class="muted">' + hint + "</small>" : "") + "</label>"; }
    function sel(label, id, opts, v, hint) { return '<label class="ce-f"><span>' + label + '</span><select id="' + id + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(v) ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>" + (hint ? '<small class="muted">' + hint + "</small>" : "") + "</label>"; }
    var tabs = '<div class="pr-tabs" role="tablist">' + [["net", "세전 → 4대보험·세금"], ["n2g", "세후 → 세전"], ["pack", "포괄임금 분해"], ["wage", "시급 → 주급·월급"], ["hour", "주휴수당 · 연장근로수당"], ["hi", "건강보험 퇴직정산"], ["rate", "요율"]].map(function (t) {
      return '<button class="btn ' + (tabOn === t[0] ? "" : "ghost") + '" type="button" role="tab" aria-selected="' + (tabOn === t[0]) + '" data-prtab="' + t[0] + '">' + t[1] + "</button>";
    }).join("") + "</div>";
    var body = "";
    if (tab === "net") {
      body = '<section class="card"><div class="ce-grid">' +
        '<input type="hidden" id="prMode" value="' + (viewPayroll.mode || "g2n") + '">' +
        f(viewPayroll.mode === "n2g" ? "세후 목표 금액(월)" : "세전 월급(비과세 포함)", "prAmt", viewPayroll.amt || "3,000,000") +
        f("식대(비과세)", "prMeal", viewPayroll.meal || "200,000", "월 20만 원까지 비과세") +
        f("자가운전보조금(비과세)", "prCar", viewPayroll.car || "0", "월 20만 원까지 비과세") +
        f("그 밖의 비과세", "prEtc", viewPayroll.etc || "0", "출산·보육수당 등") +
        f("공제대상가족 수(본인 포함)", "prFam", viewPayroll.fam || "1") +
        f("8세 이상 20세 이하 자녀 수", "prKid", viewPayroll.kid || "0") +
        sel("원천징수 비율", "prRatio", [[80, "80%"], [100, "100%"], [120, "120%"]], viewPayroll.ratio || 100, "근로자가 고른 비율") +
        f("소득세 직접 넣기(선택)", "prTax", viewPayroll.tax || "", "간이세액표 금액을 넣으면 그 금액으로 계산", ' placeholder="비우면 근사치로 계산"') +
        '</div><p class="muted pr-note">4대보험은 비과세를 뺀 금액을 기준으로 하고, 보험료는 10원 미만을 버려요. 소득세는 국세청 근로소득 간이세액표(2026.3.1 파일)에서 비과세를 뺀 월급여액·공제대상가족 수로 찾고, 8~20세 자녀 공제를 뺀 뒤 원천징수 비율을 곱해요. 월 1,000만 원 초과는 표 아래 계산식을 따라요.</p></section>' +
        '<div id="prOut"></div>';
    } else if (tab === "pack") {
      body = '<section class="card"><div class="ce-grid">' +
        sel("입력 기준", "pkBase", [["year", "연봉"], ["month", "월급"]], viewPayroll.pb || "year") +
        f(viewPayroll.pb === "month" ? "월급(원)" : "연봉(원)", "pkAmt", viewPayroll.pa || (viewPayroll.pb === "month" ? "3,000,000" : "36,000,000")) +
        f("1일 근로시간", "pkDay", viewPayroll.pd || "8", "휴게시간 뺀 실근로시간") +
        f("주 근로일수", "pkDays", viewPayroll.pw || "5") +
        f("월 야간근로시간(약정)", "pkNight", viewPayroll.pn || "0", "약정한 고정 야간근로가 있을 때만") +
        f("월 휴일근로시간(약정)", "pkHol", viewPayroll.ph || "0", "약정한 고정 휴일근로가 있을 때만") +
        '</div><p class="muted pr-note">통상시급이 최저임금 아래로 내려가지 않는 범위에서 고정 연장근로시간을 가장 많이 잡아요(법정 한도 월 52시간). 상시근로자 5인 이상 사업장 기준이에요.</p></section><div id="pkOut"></div>';
    } else if (tab === "wage") {
      body = '<section class="card"><div class="ce-grid">' +
        f("시급(원)", "wgAmt", viewPayroll.wa || String(R.minWage.toLocaleString("ko-KR")), "2026년 최저시급 " + won(R.minWage)) +
        f("1일 근로시간", "wgDay", viewPayroll.wd || "8", "휴게시간 뺀 실근로시간(7.5처럼 소수점 가능)") +
        f("주 근로일수", "wgDays", viewPayroll.ww || "5") +
        '</div></section><div id="wgOut"></div>';
    } else if (tab === "hi") {
      body = '<div id="hiBox">' + hiView(R) + "</div>";
    } else if (tab === "hour") {
      body = '<section class="card"><div class="ce-grid">' +
        sel("임금 기준", "hrBase", [["month", "월급(통상임금 합계)"], ["hour", "시급"]], viewPayroll.hb || "month") +
        f(viewPayroll.hb === "hour" ? "시급" : "월 통상임금", "hrAmt", viewPayroll.ha || "2,156,880", viewPayroll.hb === "hour" ? "" : "기본급 + 정기·일률·고정 수당. 연장수당·상여 등은 빼요") +
        f("주 소정근로시간", "hrWeek", viewPayroll.hw || "40", "주 15시간 미만이면 주휴수당 없음") +
        sel("상시근로자 5인 이상", "hrFive", [["1", "예 (가산수당 적용)"], ["0", "아니오 (가산 없음)"]], viewPayroll.h5 || "1") +
        f("월 연장근로시간", "hrOt", viewPayroll.ot || "0") +
        f("월 야간근로시간(22시~06시)", "hrNight", viewPayroll.nt || "0", "연장·휴일과 겹쳐도 야간 가산 0.5배는 따로 붙어요") +
        f("월 휴일근로 8시간 이내", "hrHol", viewPayroll.hl || "0") +
        f("월 휴일근로 8시간 초과분", "hrHol2", viewPayroll.hl2 || "0") +
        '</div></section><div id="hrOut"></div>';
    } else {
      var rows = [["np", "국민연금 요율(%) · 근로자·회사 반반"], ["npMin", "국민연금 기준소득월액 하한(원)"], ["npMax", "국민연금 기준소득월액 상한(원)"], ["hi", "건강보험 요율(%) · 반반"], ["ltc", "장기요양 (건강보험료의 %)"], ["ei", "고용보험 근로자 요율(%) · 회사도 같음"], ["eiCo", "고용안정·직업능력개발(회사만, %)"], ["ia", "산재보험(회사만, 업종별 %)"], ["minWage", "최저임금 시급(원)"]];
      body = '<section class="card"><p class="muted" style="margin-top:0">기본값은 2026년 기준이에요. 국민연금 상·하한은 2025년 7월~2026년 6월 값이라 7월에 바뀌면 고쳐 주세요. 고친 값은 이 브라우저에만 기억해요.</p><div class="ce-grid">' +
        rows.map(function (r) { return f(r[1], "rt_" + r[0], String(R[r[0]]), "기본 " + PR_DEF[r[0]]); }).join("") +
        '</div><div class="ce-actions"><button class="btn" type="button" id="rtSave">저장</button><button class="btn ghost" type="button" id="rtReset">기본값으로</button><span class="muted" id="rtMsg" role="status"></span></div>' +
        '<p class="muted pr-note">고용안정·직업능력개발 요율은 150인 미만 0.25%, 150인 이상 우선지원대상기업 0.45%, 150~1000인 미만 0.65%, 1000인 이상·국가기관 0.85%예요.</p></section>';
    }
    app.innerHTML = '<h1 class="page-title">급여 및 4대보험 계산기</h1><p class="page-sub">입력한 숫자는 저장하지 않고 이 화면에서만 계산해요.</p>' + tabs + body;
    app.querySelectorAll("[data-prtab]").forEach(function (b) { b.onclick = function () { if ((b.dataset.prtab === "n2g") !== (viewPayroll.tab === "n2g")) viewPayroll.amt = ""; viewPayroll.tab = b.dataset.prtab; viewPayroll(); }; });
    function keep(map) { Object.keys(map).forEach(function (k) { var el = document.getElementById(map[k]); if (el) viewPayroll[k] = el.value; }); }

    if (tab === "net") {
      var calc = function () {
        keep({ mode: "prMode", amt: "prAmt", meal: "prMeal", car: "prCar", etc: "prEtc", fam: "prFam", kid: "prKid", ratio: "prRatio", tax: "prTax" });
        var o = { meal: num("prMeal"), car: num("prCar"), etcNt: num("prEtc"), family: Math.max(1, Math.round(num("prFam"))), kids: Math.max(0, Math.round(num("prKid"))), ratio: num("prRatio") || 100, manualTax: num("prTax") };
        var amt = num("prAmt"), mode = document.getElementById("prMode").value;
        if (amt <= 0) { document.getElementById("prOut").innerHTML = ""; return; }
        var gross = mode === "n2g" ? prGrossFor(amt, o, R) : amt, r = prNet(gross, o, R), e = r.ins.emp, c = r.ins.co;
        var coTot = c.np + c.hi + c.ltc + c.ei + c.ia;
        document.getElementById("prOut").innerHTML =
          '<section class="card pr-sum"><div><span class="muted">세전 월급</span><b>' + won(r.gross) + '</b></div><div><span class="muted">공제 합계</span><b>' + won(r.gross - r.net) + '</b></div><div class="pr-big"><span class="muted">세후 실수령액</span><b>' + won(r.net) + "</b></div>" +
          (mode === "n2g" ? '<p class="muted" style="grid-column:1/-1;margin:0">세후 ' + won(amt) + "을 받으려면 세전 " + won(r.gross) + "이 필요해요(10원 단위).</p>" : "") + "</section>" +
          '<section class="card"><h3 style="margin-top:0">근로자 공제 · 회사 부담</h3><div class="cl-table-wrap"><table class="cl-table pr-table"><thead><tr><th>항목</th><th>근로자</th><th>회사</th><th>기준</th></tr></thead><tbody>' +
          '<tr><td>국민연금</td><td>' + won(e.np) + "</td><td>" + won(c.np) + "</td><td>기준소득월액 " + won(r.ins.npBase) + " × " + R.np / 2 + "%</td></tr>" +
          "<tr><td>건강보험</td><td>" + won(e.hi) + "</td><td>" + won(c.hi) + "</td><td>보수월액 " + won(r.taxable) + " × " + (R.hi / 2).toFixed(3).replace(/0+$/, "") + "%</td></tr>" +
          "<tr><td>장기요양</td><td>" + won(e.ltc) + "</td><td>" + won(c.ltc) + "</td><td>건강보험료 × " + R.ltc + "%</td></tr>" +
          "<tr><td>고용보험</td><td>" + won(e.ei) + "</td><td>" + won(c.ei) + "</td><td>근로자 " + R.ei + "% · 회사 " + (R.ei + R.eiCo).toFixed(2) + "%</td></tr>" +
          "<tr><td>산재보험</td><td>-</td><td>" + won(c.ia) + "</td><td>" + (R.ia ? "업종 요율 " + R.ia + "%" : "'요율' 탭에서 업종 요율을 넣어 주세요") + "</td></tr>" +
          "<tr><td>소득세</td><td>" + won(r.it) + "</td><td>-</td><td>" + (o.manualTax > 0 ? "직접 넣은 금액" : (window.GANYI ? "간이세액표(" + esc(window.GANYI.source.replace(/^.*, /, "").replace(" 파일", "")) + ") · " : "간이세액표 근사 · ") + o.ratio + "%") + "</td></tr>" +
          "<tr><td>지방소득세</td><td>" + won(r.lt) + "</td><td>-</td><td>소득세 × 10%</td></tr>" +
          '<tr class="pr-tot"><td>합계</td><td>' + won(r.gross - r.net) + "</td><td>" + won(coTot) + "</td><td>회사 총 인건비 " + won(r.gross + coTot) + "</td></tr>" +
          "</tbody></table></div><p class=\"muted pr-note\">비과세 " + won(r.nt) + "은 4대보험·소득세 기준에서 빠져요.</p>" + prPrintBtn() + "</section>";
      };
      app.querySelectorAll(".card input, .card select").forEach(function (i) { if (i.id !== "prMode") i.addEventListener("input", calc); });
      loadGanyi(calc);
    } else if (tab === "hour") {
      var calcH = function () {
        keep({ hb: "hrBase", ha: "hrAmt", hw: "hrWeek", h5: "hrFive", ot: "hrOt", nt: "hrNight", hl: "hrHol", hl2: "hrHol2" });
        var week = num("hrWeek"), five = document.getElementById("hrFive").value === "1";
        var juhu = week >= 15 ? Math.min(week / 40 * 8, 8) : 0;
        var mHours = Math.round((week + juhu) * 365 / 7 / 12);  /* 실무처럼 정수로 반올림: 주 40시간 → 209시간 */
        var hourly = document.getElementById("hrBase").value === "hour" ? num("hrAmt") : (mHours ? num("hrAmt") / mHours : 0);
        var m = five ? 1.5 : 1, ot = num("hrOt"), nt = num("hrNight"), h1 = num("hrHol"), h2 = num("hrHol2");
        var pay = { ot: hourly * ot * m, nt: five ? hourly * nt * 0.5 : 0, h1: hourly * h1 * m, h2: hourly * h2 * (five ? 2 : 1) };
        var tot = pay.ot + pay.nt + pay.h1 + pay.h2;
        var low = hourly > 0 && hourly < R.minWage;
        document.getElementById("hrOut").innerHTML =
          '<section class="card pr-sum"><div><span class="muted">통상시급</span><b>' + won(hourly) + '</b></div><div><span class="muted">주휴시간 · 주휴수당(1주)</span><b>' + (Math.round(juhu * 100) / 100) + "시간 · " + won(juhu * hourly) + '</b></div><div><span class="muted">월 유급 기준시간</span><b>' + mHours + "시간</b></div>" +
          '<div class="pr-big"><span class="muted">이번 달 가산수당 합계</span><b>' + won(tot) + "</b></div></section>" +
          (low ? '<div class="card ask-form"><b>통상시급이 2026년 최저임금 ' + won(R.minWage) + "보다 낮아요.</b><span class=\"muted\">최저임금 판단은 산입 범위가 달라 따로 확인이 필요해요.</span></div>" : "") +
          '<section class="card"><div class="cl-table-wrap"><table class="cl-table pr-table"><thead><tr><th>항목</th><th>시간</th><th>배율</th><th>금액</th></tr></thead><tbody>' +
          "<tr><td>연장근로수당</td><td>" + ot + "</td><td>" + m + "배</td><td>" + won(pay.ot) + "</td></tr>" +
          "<tr><td>야간근로 가산</td><td>" + nt + "</td><td>" + (five ? "0.5배" : "없음") + "</td><td>" + won(pay.nt) + "</td></tr>" +
          "<tr><td>휴일근로(8시간 이내)</td><td>" + h1 + "</td><td>" + m + "배</td><td>" + won(pay.h1) + "</td></tr>" +
          "<tr><td>휴일근로(8시간 초과)</td><td>" + h2 + "</td><td>" + (five ? 2 : 1) + "배</td><td>" + won(pay.h2) + "</td></tr>" +
          '<tr class="pr-tot"><td>합계</td><td></td><td></td><td>' + won(tot) + "</td></tr></tbody></table></div>" +
          '<p class="muted pr-note">주휴시간 = 주 소정근로시간 ÷ 40 × 8 (최대 8시간). 월 유급 기준시간 = (주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12를 반올림 → 주 40시간이면 209시간. 통상시급 = 월 통상임금 ÷ 월 유급 기준시간. 근로기준법 제55조·제56조, 같은 법 시행령 제6조 기준이에요. 금액은 원 미만 반올림했어요.</p>' + prPrintBtn() + "</section>";
      };
      document.getElementById("hrBase").onchange = function () { keep({ hb: "hrBase" }); viewPayroll.ha = ""; viewPayroll(); };
      app.querySelectorAll(".card input, .card select").forEach(function (i) { if (i.id !== "hrBase") i.addEventListener("input", calcH); });
      calcH();
    } else if (tab === "pack") {
      var calcP = function () {
        keep({ pb: "pkBase", pa: "pkAmt", pd: "pkDay", pw: "pkDays", pn: "pkNight", ph: "pkHol" });
        var M = num("pkAmt") / (document.getElementById("pkBase").value === "year" ? 12 : 1);
        var week = num("pkDay") * num("pkDays"), reg = Math.min(week, 40), juhu = reg >= 15 ? Math.min(reg / 40 * 8, 8) : 0;
        var base = Math.round((reg + juhu) * 365 / 7 / 12), N = num("pkNight"), H = num("pkHol"), w = R.minWage;
        var out = document.getElementById("pkOut"); if (M <= 0 || base <= 0) { out.innerHTML = ""; return; }
        var room = M / w - base - N * 0.5 - H * 1.5, ot = Math.min(Math.max(Math.floor(room / 1.5 * 100) / 100, 0), 52);
        var unit = base + ot * 1.5 + N * 0.5 + H * 1.5, hourly = M / unit;
        var pOt = Math.ceil(hourly * ot * 1.5), pN = Math.ceil(hourly * N * 0.5), pH = Math.ceil(hourly * H * 1.5), basic = Math.round(M) - pOt - pN - pH;
        var weekOt = Math.floor(ot / (365 / 7 / 12) * 100) / 100;
        out.innerHTML = (room < 0 ? '<div class="card ask-form"><b>이 월급으로는 소정근로시간만으로도 최저임금(' + won(w) + ')에 못 미쳐요.</b><span class="muted">고정 연장근로를 넣을 수 없어요.</span></div>' : "") +
          '<section class="card pr-sum"><div><span class="muted">월 급여</span><b>' + won(M) + '</b></div><div><span class="muted">통상시급</span><b>' + won(Math.floor(hourly)) + '</b></div><div class="pr-big"><span class="muted">최대 고정 연장근로</span><b>월 ' + ot + "시간</b></div>" +
          '<p class="muted" style="grid-column:1/-1;margin:0">주 ' + weekOt + "시간 · " + (ot >= 52 ? "법정 한도(월 52시간)에 닿았어요." : "통상시급이 최저임금 " + won(w) + "이 되는 지점이에요.") + "</p></section>" +
          '<section class="card"><div class="cl-table-wrap"><table class="cl-table pr-table"><thead><tr><th>임금 항목</th><th>월 금액</th><th>산식</th></tr></thead><tbody>' +
          "<tr><td>기본급</td><td>" + won(basic) + "</td><td>월 급여 − 수당 합계 (" + base + "시간분)</td></tr>" +
          "<tr><td>고정 연장근로수당</td><td>" + won(pOt) + "</td><td>통상시급 × " + ot + "시간 × 1.5</td></tr>" +
          (N ? "<tr><td>고정 야간근로수당</td><td>" + won(pN) + "</td><td>통상시급 × " + N + "시간 × 0.5</td></tr>" : "") +
          (H ? "<tr><td>고정 휴일근로수당</td><td>" + won(pH) + "</td><td>통상시급 × " + H + "시간 × 1.5</td></tr>" : "") +
          '<tr class="pr-tot"><td>합계</td><td>' + won(M) + "</td><td></td></tr></tbody></table></div>" +
          '<p class="muted pr-note">월 소정근로시간 = (주 소정근로 + 주휴시간) × 365 ÷ 7 ÷ 12 반올림 → 주 40시간이면 209시간. 통상시급 = 월 급여 ÷ (소정근로 + 연장 × 1.5 + 야간 × 0.5 + 휴일 × 1.5). 연장시간은 소수점 둘째 자리에서 버려서 통상시급이 최저임금 밑으로 가지 않게 했고, 수당은 원 단위 올림, 기본급은 나머지예요. 근로계약서에 고정 연장시간과 수당을 따로 적어야 포괄임금 약정으로 인정받기 쉬워요.</p>' + prPrintBtn() + "</section>";
      };
      document.getElementById("pkBase").onchange = function () { keep({ pb: "pkBase" }); viewPayroll.pa = ""; viewPayroll(); };
      app.querySelectorAll(".card input, .card select").forEach(function (i) { if (i.id !== "pkBase") i.addEventListener("input", calcP); });
      calcP();
    } else if (tab === "wage") {
      var calcW = function () {
        keep({ wa: "wgAmt", wd: "wgDay", ww: "wgDays" });
        var h = num("wgAmt"), d = num("wgDay"), n = num("wgDays"), week = d * n, reg = Math.min(week, 40);
        var juhu = reg >= 15 ? Math.min(reg / 40 * 8, 8) : 0, mH = Math.round((reg + juhu) * 365 / 7 / 12), wp = h * (reg + juhu), mp = h * mH;
        var out = document.getElementById("wgOut"); if (h <= 0 || week <= 0) { out.innerHTML = ""; return; }
        out.innerHTML = (h < R.minWage ? '<div class="card ask-form"><b>시급이 2026년 최저임금 ' + won(R.minWage) + "보다 낮아요.</b></div>" : "") +
          (week > 40 || d > 8 ? '<div class="card ask-form"><b>1일 8시간 또는 주 40시간을 넘는 시간은 연장근로(1.5배)예요.</b><span class="muted">아래는 주 40시간까지만 계산했어요. 넘는 시간은 \'주휴수당 · 연장근로수당\' 탭에서 계산해 주세요.</span></div>' : "") +
          '<section class="card pr-sum"><div><span class="muted">주급 (주휴 포함)</span><b>' + won(wp) + '</b></div><div class="pr-big"><span class="muted">월급 환산 (주휴 포함)</span><b>' + won(mp) + '</b></div><div><span class="muted">연봉 환산</span><b>' + won(mp * 12) + "</b></div></section>" +
          '<section class="card"><div class="cl-table-wrap"><table class="cl-table pr-table"><thead><tr><th>구분</th><th>금액·시간</th><th>산식</th></tr></thead><tbody>' +
          "<tr><td>주 소정근로시간</td><td>" + reg + "시간</td><td>" + d + "시간 × " + n + "일" + (week > 40 ? " (40시간까지)" : "") + "</td></tr>" +
          "<tr><td>주휴시간</td><td>" + Math.round(juhu * 100) / 100 + "시간</td><td>" + (reg >= 15 ? "주 " + reg + "시간 ÷ 40 × 8" : "주 15시간 미만이라 없음") + "</td></tr>" +
          "<tr><td>주급</td><td>" + won(wp) + "</td><td>" + won(h) + " × " + Math.round((reg + juhu) * 100) / 100 + "시간</td></tr>" +
          "<tr><td>월 환산시간</td><td>" + mH + "시간</td><td>주 " + Math.round((reg + juhu) * 100) / 100 + "시간 × 365 ÷ 7 ÷ 12 반올림</td></tr>" +
          "<tr><td>월급</td><td>" + won(mp) + "</td><td>" + won(h) + " × " + mH + "시간</td></tr>" +
          "<tr><td>연봉 환산</td><td>" + won(mp * 12) + "</td><td>월급 × 12</td></tr></tbody></table></div>" +
          '<p class="muted pr-note">주휴수당은 1주 소정근로 15시간 이상이고 그 주 소정근로일을 개근했을 때 생겨요(근로기준법 제55조, 같은 법 시행령 제30조).</p>' + prPrintBtn() + "</section>";
      };
      app.querySelectorAll(".card input").forEach(function (i) { i.addEventListener("input", calcW); });
      calcW();
    } else if (tab === "hi") {
      hiBind(R);
    } else {
      document.getElementById("rtSave").onclick = function () {
        var o = {}; Object.keys(PR_DEF).forEach(function (k) { o[k] = num("rt_" + k); });
        store(PR_KEY, JSON.stringify(o)); document.getElementById("rtMsg").textContent = "저장했어요.";
      };
      document.getElementById("rtReset").onclick = function () { store(PR_KEY, "{}"); viewPayroll(); document.getElementById("rtMsg").textContent = "기본값으로 돌렸어요."; };
    }
  }

  /* 계산기·만들 기능: 아직 만들지 않은 기능을 사용자가 볼 수 있게 모아 둔 목록. 만들면 이 자리에 붙여요. */
  var PLANNED = [
    { t: "감면·공제 업종 검색", d: "2026-12-30",
      li: ["업종명이나 업종코드로 찾으면 조특법 제7조 중소기업 특별세액감면, 제6조 창업중소기업 등 세액감면 대상 업종인지 보여 주기",
           "근거를 함께 표시: 조문에 열거된 업종 이름과 한국표준산업분류(코드·분류명)",
           "업종 말고도 따져야 할 요건(중소기업 해당 여부, 수도권·지역, 창업 요건, 감면 기간 등)은 안내 목록으로"] },
    { t: "통합고용세액공제 계산기", d: "처음 계획",
      li: ["조세특례제한법 제29조의8 기준으로 상시근로자 증가 인원과 공제액 계산", "청년·장애인 등 우대 인원 구분, 사후관리(인원 감소 시 추가 납부) 확인", "입력한 숫자는 저장하지 않고 화면에서만 계산"] },
    { t: "임원퇴직금 한도초과 계산기", d: "질문함 · 2026-11-20",
      li: ["법인세법 한도 → 소득세법 한도 순서로 초과액 계산 (12강 CASE 1 산식 참고)", "손금불산입·상여 처분 금액과 원천징수영수증 기재 위치까지 정리"] },
    { t: "매매기준율 환율 가져오기", d: "질문함 · 2026-11-20",
      li: ["서울외국환중개 매매기준율을 날짜별로 불러오기", "외화 거래 환산(기말 평가 등)에 바로 쓰기"] },
    { t: "급여자료 ↔ 원천세 신고내역 대사", d: "2026-12-12",
      li: ["거래처 급여자료(인원·지급액·원천세)와 원천세 신고내역을 월별로 맞춰 보기", "차이가 나는 달·사람을 표시"] }
  ];
  /* 계획표 (사람 요청 2026-12-14): 만들 기능을 달 단위 타임라인으로 보고 직접 고친다. 이 브라우저(localStorage)에 저장, 백업 파일로 옮길 수 있음 */
  var PLAN_URL = "https://claude.ai/artifact/GY37vBDKjpfC7nmDYzvfMC";  /* 모든 기기에서 같이 쓰는 계획표 (2026-12-16) */
  var PLAN_KEY = "plan-timeline";
  var PLAN_DEFAULT = [
    { t: "자료 자동 수집 (부가세 홈택스 자료)", s: "2026-12", e: "2026-12", st: "진행", m: "1기 확정·2기 예정 완료, 반기 2기 확정은 1월" },
    { t: "법인세 검토 체크리스트", s: "2026-12", e: "2026-12", st: "완료", m: "PC 곳간에만" },
    { t: "인건비 리포트", s: "2026-12", e: "2026-12", st: "완료", m: "자동 채우기는 급여자료 대사와 함께" },
    { t: "개인사업자 조회 (사업용 계좌·현금영수증 가산세)", s: "2027-01", e: "2027-01", st: "예정", m: "화면지도부터" },
    { t: "연말정산 소득·세액공제 체크리스트", s: "2026-12", e: "2026-12", st: "완료", m: "" },
    { t: "연말정산 계산기", s: "2026-12", e: "2026-12", st: "완료", m: "인터넷판에도 공개" },
    { t: "급여자료 ↔ 원천세 신고내역 대사", s: "2027-02", e: "2027-02", st: "예정", m: "" },
    { t: "감면·공제 업종 검색", s: "2027-02", e: "2027-03", st: "예정", m: "조특법 제6조·제7조 업종, 표준산업분류 근거" },
    { t: "통합고용세액공제 계산기", s: "2027-03", e: "2027-03", st: "예정", m: "법인세 신고 전" },
    { t: "임원퇴직금 한도초과 계산기", s: "2027-03", e: "2027-03", st: "예정", m: "" },
    { t: "매매기준율 환율 가져오기", s: "2027-04", e: "2027-04", st: "예정", m: "" }
  ];
  /* 나중에 더한 계획: 이 기기에 저장된 계획표가 있으면 지우지 않고 이 항목만 한 번 끼워 넣음 (2026-12-30) */
  var PLAN_ADDED = [{ id: "plan-add-cts1", has: "전산세무", item: { t: "전산세무 1급 시험 준비 (4/3 시험)", s: "2027-01", e: "2027-04", st: "진행", m: "세무 공부 > 전산세무 1급 계획에서 단계별로 체크" } },
                    { id: "plan-add-2026-12-30", item: { t: "감면·공제 업종 검색", s: "2027-02", e: "2027-03", st: "예정", m: "조특법 제6조·제7조 업종, 표준산업분류 근거" } }];
  PLAN_DEFAULT.unshift({ t: "전산세무 1급 시험 준비 (4/3 시험)", s: "2027-01", e: "2027-04", st: "진행", m: "세무 공부 > 전산세무 1급 계획에서 단계별로 체크" });
  function planLoad() {
    var x; try { x = JSON.parse(store(PLAN_KEY) || "null"); } catch (e) { x = null; }
    if (!Array.isArray(x)) return PLAN_DEFAULT.slice();
    var changed = false;
    PLAN_ADDED.forEach(function (a) {
      if (store(a.id)) return;
      if (!x.some(function (y) { return y.t === a.item.t || (a.has && String(y.t).indexOf(a.has) !== -1); })) {
        var at = x.length; for (var i = 0; i < x.length; i++) if ((x[i].e || "9999") > a.item.e) { at = i; break; }
        x.splice(at, 0, JSON.parse(JSON.stringify(a.item))); changed = true;
      }
      store(a.id, "1");
    });
    /* 전산세무 시작 달 12월 → 1월 (2026-12-30 일정 조정). 사람이 이미 다른 달로 바꿨으면 두기 */
    if (!store("plan-fix-cts1-start")) {
      x.forEach(function (y) { if (y.t === "전산세무 1급 시험 준비 (4/3 시험)" && y.s === "2026-12") { y.s = "2027-01"; changed = true; } });
      store("plan-fix-cts1-start", "1");
    }
    if (changed) store(PLAN_KEY, JSON.stringify(x));
    return x;
  }
  function planSave(list) { store(PLAN_KEY, JSON.stringify(list)); }
  function ymAdd(ym, n) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + "-" + (m < 9 ? "0" : "") + (m + 1); }
  function planHtml(list, editing) {
    var now = new Date(), cur = now.getFullYear() + "-" + (now.getMonth() < 9 ? "0" : "") + (now.getMonth() + 1);
    var lo = cur, hi = ymAdd(cur, 5);
    list.forEach(function (x) { if (x.s && x.s < lo) lo = x.s; if (x.e && x.e > hi) hi = x.e; });
    var months = [], m = lo; while (m <= hi && months.length < 24) { months.push(m); m = ymAdd(m, 1); }
    var head = '<tr><th class="pl-title">할 일</th><th class="pl-st">상태</th>' + months.map(function (x) { return '<th class="pl-m' + (x === cur ? " now" : "") + '">' + (x.slice(5) === "01" || x === months[0] ? x.slice(2, 4) + "년 " : "") + (+x.slice(5)) + "월</th>"; }).join("") + "</tr>";
    var body = list.map(function (x, i) {
      var cells = months.map(function (mm) {
        var on = x.s && x.e && mm >= x.s && mm <= x.e;
        return '<td class="pl-c' + (mm === cur ? " now" : "") + '">' + (on ? '<span class="pl-bar ' + ({ "완료": "done", "진행": "doing" }[x.st] || "todo") + (mm === x.s ? " s" : "") + (mm === x.e ? " e" : "") + '"></span>' : "") + "</td>";
      }).join("");
      if (editing) return '<tr data-i="' + i + '"><td class="pl-title"><input class="pl-in" data-k="t" value="' + esc(x.t) + '"><input class="pl-in pl-memo" data-k="m" placeholder="메모" value="' + esc(x.m || "") + '">' +
        '<span class="pl-ym"><input type="month" data-k="s" value="' + esc(x.s) + '"> ~ <input type="month" data-k="e" value="' + esc(x.e) + '"></span>' +
        '<span class="pl-ops"><button type="button" class="btn ghost sm" data-op="up">▲</button><button type="button" class="btn ghost sm" data-op="down">▼</button><button type="button" class="btn ghost sm" data-op="del">지우기</button></span></td>' +
        '<td class="pl-st"><select data-k="st">' + ["예정", "진행", "완료", "보류"].map(function (o) { return "<option" + (o === x.st ? " selected" : "") + ">" + o + "</option>"; }).join("") + "</select></td>" + cells + "</tr>";
      return '<tr><td class="pl-title"><b>' + esc(x.t) + "</b>" + (x.m ? '<div class="muted pl-note">' + esc(x.m) + "</div>" : "") + '</td><td class="pl-st"><span class="pill pl-' + ({ "완료": "done", "진행": "doing", "보류": "hold" }[x.st] || "todo") + '">' + esc(x.st || "예정") + "</span></td>" + cells + "</tr>";
    }).join("");
    return '<div class="pl-wrap"><table class="pl-table"><thead>' + head + "</thead><tbody>" + (body || '<tr><td colspan="' + (2 + months.length) + '" class="muted">할 일이 없어요. \'고치기\'에서 더해 주세요.</td></tr>') + "</tbody></table></div>";
  }
  var planEditing = false;
  function planCard() {
    var list = planLoad();
    return '<section class="card pl-card" id="planCard"><div class="pl-headrow"><h2 class="pl-h">계획표</h2>' +
      (planEditing ? '<button type="button" class="btn" id="plDone">다 고쳤어요</button><button type="button" class="btn ghost" id="plAdd">+ 할 일 더하기</button><button type="button" class="btn ghost" id="plReset">처음 계획으로</button>'
                   : '<button type="button" class="btn ghost" id="plEdit">고치기</button><button type="button" class="btn ghost" id="plExport">백업 내려받기</button><label class="btn ghost" for="plImport">백업 불러오기</label><input type="file" id="plImport" accept=".json" hidden>') +
      '<span class="muted" id="plMsg" role="status"></span></div>' +
      '<p class="muted pl-sub">달마다 무엇을 끝낼지 보는 표예요. 막대 색: <span class="pl-key todo"></span>예정 <span class="pl-key doing"></span>진행 <span class="pl-key done"></span>완료. 이 PC 브라우저에 저장돼요(휴대폰과는 따로) — 옮길 땐 백업 파일을 쓰세요.</p>' +
      planHtml(list, planEditing) + "</section>";
  }
  function planBind() {
    var list = planLoad(), msg = document.getElementById("plMsg");
    function redraw() { var c = document.getElementById("planCard"); c.outerHTML = planCard(); planBind(); }
    var q = function (id) { return document.getElementById(id); };
    /* 기한(끝 달)을 정하면 끝 달 → 시작 달 순으로 다시 줄 세움. 같은 달끼리는 손으로 정한 순서 유지 (2026-12-21) */
    function bySchedule() { list.sort(function (a, b) { return (a.e || "9999").localeCompare(b.e || "9999") || (a.s || "9999").localeCompare(b.s || "9999"); }); }
    if (q("plEdit")) q("plEdit").onclick = function () { planEditing = true; redraw(); };
    if (q("plDone")) q("plDone").onclick = function () { planEditing = false; redraw(); };
    if (q("plAdd")) q("plAdd").onclick = function () { var n = new Date(), ym = n.getFullYear() + "-" + (n.getMonth() < 9 ? "0" : "") + (n.getMonth() + 1); list.push({ t: "새 할 일", s: ym, e: ym, st: "예정", m: "" }); bySchedule(); planSave(list); redraw(); };
    if (q("plReset")) q("plReset").onclick = function () { if (confirm("지금 계획표를 지우고 처음 계획으로 돌릴까요?")) { planSave(PLAN_DEFAULT.slice()); redraw(); } };
    if (q("plExport")) q("plExport").onclick = function () {
      var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(list, null, 1)], { type: "application/json" }));
      a.download = "숫자곳간_계획표_" + new Date().toISOString().slice(0, 10) + ".json"; a.click(); msg.textContent = "백업 파일을 내려받았어요.";
    };
    if (q("plImport")) q("plImport").onchange = function () {
      var f = this.files[0]; if (!f) return; var rd = new FileReader();
      rd.onload = function () { try { var x = JSON.parse(rd.result); if (!Array.isArray(x)) throw 0; planSave(x); redraw(); document.getElementById("plMsg").textContent = "불러왔어요."; } catch (e) { msg.textContent = "계획표 백업 파일이 아니에요."; } };
      rd.readAsText(f);
    };
    document.querySelectorAll("#planCard tr[data-i]").forEach(function (tr) {
      var i = +tr.dataset.i;
      tr.querySelectorAll("[data-k]").forEach(function (el) {
        el.onchange = function () {
          var k = el.dataset.k; list[i][k] = el.value;
          if (k === "s" && list[i].e && list[i].e < el.value) list[i].e = el.value;
          if (k === "e" && list[i].s && list[i].s > el.value) list[i].s = el.value;
          if (k === "s" || k === "e") bySchedule();
          planSave(list);
          if (k !== "t" && k !== "m") { redraw(); if (k === "s" || k === "e") document.getElementById("plMsg").textContent = "기한 순서로 다시 줄 세웠어요. ▲▼로 바꿀 수 있어요."; } else msg.textContent = "저장했어요.";
        };
      });
      tr.querySelectorAll("[data-op]").forEach(function (b) {
        b.onclick = function () {
          var op = b.dataset.op;
          if (op === "del") { if (!confirm("'" + list[i].t + "' 을(를) 지울까요?")) return; list.splice(i, 1); }
          if (op === "up" && i > 0) list.splice(i - 1, 0, list.splice(i, 1)[0]);
          if (op === "down" && i < list.length - 1) list.splice(i + 1, 0, list.splice(i, 1)[0]);
          planSave(list); redraw();
        };
      });
    });
  }
  /* 전산세무 1급 계획 (2026-12-30): 공개 정보만. 체크는 이 기기 브라우저(localStorage "cts1-check")에 저장, 백업 파일로 옮김 */
  var CTS = {
    exam: "2027-04-03",
    dates: [["원서접수", "3/4(목) ~ 3/10(수)"], ["시험", "4/3(토)"], ["합격 발표", "4/22(목)"], ["예비: 132회", "6/5(토)"]],
    src: "https://license.kacpta.or.kr/web/info/info_outline.aspx",
    score: [["이론", "재무회계", 10, "10%"], ["이론", "원가회계", 10, "25%"], ["이론", "세무회계(법인세·부가세·소득세, 연말정산 포함)", 10, "5%"],
            ["실무", "전표입력·결산", 15, "10%"], ["실무", "부가가치세", 15, "10%"], ["실무", "원천제세", 10, "5%"], ["실무", "법인세무조정", 30, "20%"], ["", "기출 실전", "", "15%"]],
    steps: [
      { rest: "준비: 수강 신청만 하고 쉬기", a: "2026-12-30", b: "2027-01-03" },
      { n: "원가 기초", a: "2027-01-04", b: "2027-01-13", l: ["2027-01-04", "2027-01-09", "원가 흐름, 제조원가명세서, 부문별·개별원가"], p: ["2027-01-10", "2027-01-13", "기출 원가"], ok: "제조원가명세서를 혼자 채운다" },
      { n: "원가 마무리", a: "2027-01-14", b: "2027-01-24", l: ["2027-01-14", "2027-01-20", "종합·결합·표준원가"], p: ["2027-01-21", "2027-01-24", "기출 원가"], ok: "원가 5문제 중 4개 정답" },
      { n: "재무회계·세무 이론", a: "2027-01-25", b: "2027-02-05", l: ["2027-01-25", "2027-01-28", "재무회계(사채, 유가증권, 자본, 회계변경)"], l2: ["2027-01-29", "2027-01-31", "부가세·소득세 이론(공급시기, 영세율·면세, 소득 구분, 연말정산 공제 요건)"], p: ["2027-02-01", "2027-02-05", "기출 이론 2회분"], ok: "이론 30점 중 21점" },
      { rest: "설 연휴 쉬기", a: "2027-02-06", b: "2027-02-09" },
      { n: "KcLep 전표·결산", a: "2027-02-10", b: "2027-02-16", l: ["2027-02-10", "2027-02-11", "설치·화면 익히기"], p: ["2027-02-12", "2027-02-16", "기출 전표·결산"], ok: "15점 중 10점" },
      { n: "부가가치세", a: "2027-02-17", b: "2027-02-23", l: ["2027-02-17", "2027-02-18", "신고서·부속서류"], p: ["2027-02-19", "2027-02-23", "기출 3회분"], ok: "15점 중 10점" },
      { n: "원천제세", a: "2027-02-24", b: "2027-03-02", l: ["2027-02-24", "2027-02-25", "사원등록·연말정산·원천신고"], p: ["2027-02-26", "2027-03-02", "기출 3회분"], ok: "10점 중 7점" },
      { n: "법인세무조정", a: "2027-03-03", b: "2027-03-14", l: ["2027-03-03", "2027-03-06", "서식 입력, 주식등변동상황명세서 등"], p: ["2027-03-07", "2027-03-14", "기출 4회분"], ok: "30점 중 22점" },
      { n: "기출 실전", a: "2027-03-15", b: "2027-04-02", l: null, p: ["2027-03-15", "2027-04-02", "시간 재고 6회분, 틀린 문제 다시"], ok: "최근 3회 모두 70점 이상" }
    ],
    links: [
      ["1~2", [["GSEEK 독공 전산세무1급 8~13차시", "https://www.gseek.kr/course/online/certification/private/computerized-tax-accounting/computerized-tax-level1-accounting"], ["보충: 유튜브 원가회계 정리(1)", "https://www.youtube.com/watch?v=5bArhXU9ZBA"]]],
      ["3", [["GSEEK 재무회계 앞부분", "https://www.gseek.kr/course/online/certification/private/computerized-tax-accounting/computerized-tax-level1-accounting"], ["곳간 법인세 요약", "#/lectures"]]],
      ["4~6", [["유튜브 121회 실무 풀이", "https://www.youtube.com/watch?v=r2d2VCeOAGo"], ["유튜브 125회 이론·실무 풀이", "https://www.youtube.com/watch?v=q5EHK0lJr7k"]]],
      ["7", [["셀파전산회계 법인조정 24편", "https://www.youtube.com/playlist?list=PLI496A1RK6IzUXLVQhZIldiYX8QzDcbhS"], ["곳간 법인세 45강 요약", "#/lectures"]]],
      ["8", [["GSEEK 14~19차시", "https://www.gseek.kr/course/online/certification/private/computerized-tax-accounting/computerized-tax-level1-accounting"], ["한국세무사회 자격시험", "https://license.kacpta.or.kr"]]]
    ]
  };
  /* 일정은 1~4월 달력으로 봄 (2026-12-30). 띠를 누르면 아래에 그 단계의 할 일·기준·강의·체크. 체크 키(s1l, s1p …)는 예전 표와 같음 */
  var CTS_KEY = "cts1-check", ctsMonth = null, ctsSel = null;
  var CTS_SN = ["원가", "원가②", "이론", "전표", "부가세", "원천", "법인", "기출"];
  var CTS_LINKGRP = ["1~2", "1~2", "3", "4~6", "4~6", "4~6", "7", "8"];
  var CTS_EV = [["2027-03-04", "2027-03-10", "접수"], ["2027-04-03", "2027-04-03", "🎯 시험"], ["2027-04-22", "2027-04-22", "발표"]];
  function ctsYmd(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function viewCts1() {
    var ck; try { ck = JSON.parse(store(CTS_KEY) || "{}") || {}; } catch (e) { ck = {}; }
    var today = ctsYmd(new Date());
    var dd = Math.round((new Date(CTS.exam + "T00:00:00") - new Date(today + "T00:00:00")) / 864e5);
    var md = function (s) { return +s.slice(5, 7) + "/" + +s.slice(8, 10); };
    var rg = function (r) { return md(r[0]) + "~" + md(r[1]); };
    /* 단계 목록: k=1..8 (쉬는 구간 제외) */
    var steps = [], k = 0, done = 0, total = 0;
    CTS.steps.forEach(function (s) {
      if (s.rest) { steps.push({ rest: 1, s: s, sn: s.rest.indexOf("준비") === 0 ? "준비" : "설 연휴" }); return; }
      k++; var it = { k: k, s: s, sn: CTS_SN[k - 1] }; steps.push(it);
      total += (s.l ? 1 : 0) + 1; done += (s.l && ck["s" + k + "l"] ? 1 : 0) + (ck["s" + k + "p"] ? 1 : 0);
    });
    /* 날짜별 띠 */
    var bars = [];
    steps.forEach(function (it) {
      var s = it.s;
      if (it.rest) { bars.push({ a: s.a, b: s.b, t: it.sn, c: 0, k: 0 }); return; }
      if (s.l) bars.push({ a: s.l[0], b: s.l[1], t: it.sn + " 수강", c: it.k, k: it.k });
      if (s.l2) bars.push({ a: s.l2[0], b: s.l2[1], t: it.sn + " 수강", c: it.k, k: it.k });
      bars.push({ a: s.p[0], b: s.p[1], t: it.sn + " 실습", c: it.k, k: it.k, p: 1 });
    });
    var months = ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04"];
    if (!ctsMonth) ctsMonth = months.indexOf(today.slice(0, 7)) !== -1 ? today.slice(0, 7) : (today < "2026-12" ? months[0] : months[months.length - 1]);
    if (ctsSel == null) { var cur = steps.filter(function (it) { return today >= it.s.a && today <= it.s.b; })[0]; ctsSel = cur && !cur.rest ? cur.k : (cur ? 0 : 1); }
    var mi = months.indexOf(ctsMonth), y = +ctsMonth.slice(0, 4), m = +ctsMonth.slice(5, 7) - 1;
    var first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), cells = "";
    for (var i = 0; i < first.getDay(); i++) cells += '<div class="cc cc-x"></div>';
    for (var d = 1; d <= days; d++) {
      var ds = ctsYmd(new Date(y, m, d)), dow = new Date(y, m, d).getDay();
      var bs = bars.filter(function (b) { return ds >= b.a && ds <= b.b; });
      var ev = CTS_EV.filter(function (e) { return ds >= e[0] && ds <= e[1]; });
      cells += '<div class="cc' + (ds === today ? " cc-today" : "") + (dow === 0 ? " cc-sun" : dow === 6 ? " cc-sat" : "") + (bs.some(function (b) { return b.k && b.k === ctsSel; }) ? " cc-on" : "") + '"' + (bs.length ? ' data-k="' + bs[0].k + '"' : "") + '>' +
        '<span class="cd">' + d + (ds === today ? '<em>오늘</em>' : "") + "</span>" +
        ev.map(function (e) { return '<span class="cev">' + e[2] + "</span>"; }).join("") +
        bs.map(function (b) { return '<button type="button" class="cb c' + b.c + (b.p ? " cb-p" : "") + (b.k && b.k === ctsSel ? " sel" : "") + '" data-k="' + b.k + '" title="' + esc(b.t) + '"><span class="cb-t">' + esc(b.t) + "</span></button>"; }).join("") + "</div>";
    }
    /* 고른 단계 자세히 */
    var it = steps.filter(function (x) { return !x.rest && x.k === ctsSel; })[0], det;
    if (!it) {
      var r = steps.filter(function (x) { return x.rest && today >= x.s.a && today <= x.s.b; })[0] || steps[0];
      det = '<div class="cdet"><b>' + esc(r.s.rest) + "</b> <span class=\"muted\">" + md(r.s.a) + "~" + md(r.s.b) + '</span><p class="muted" style="margin:6px 0 0">달력의 띠를 누르면 그 단계의 할 일과 체크가 여기에 보여요.</p></div>';
    } else {
      var s = it.s, id = "s" + it.k, lk = CTS.links.filter(function (x) { return x[0] === CTS_LINKGRP[it.k - 1]; })[0];
      var box = function (key, lab) { return '<label class="ct-ck"><input type="checkbox" data-ck="' + key + '"' + (ck[key] ? " checked" : "") + "> " + lab + "</label>"; };
      det = '<div class="cdet c' + it.k + 'b"><div class="cdet-h"><b>' + it.k + ". " + esc(s.n) + '</b> <span class="muted">' + md(s.a) + "~" + md(s.b) + "</span>" +
        '<span class="cdet-ck">' + (s.l ? box(id + "l", "수강 완료") : "") + box(id + "p", "실습 완료") + "</span></div>" +
        '<table class="ct-t"><tbody>' +
        (s.l ? "<tr><th>수강</th><td><span class=\"ct-d\">" + rg(s.l) + "</span> " + esc(s.l[2]) + (s.l2 ? "<br><span class=\"ct-d\">" + rg(s.l2) + "</span> " + esc(s.l2[2]) : "") + "</td></tr>" : "") +
        "<tr><th>실습</th><td><span class=\"ct-d\">" + rg(s.p) + "</span> " + esc(s.p[2]) + "</td></tr>" +
        "<tr><th>끝났다는 기준</th><td>" + esc(s.ok) + "</td></tr>" +
        (lk ? "<tr><th>강의</th><td>" + lk[1].map(function (x) { return '<a href="' + x[1] + '"' + (/^http/.test(x[1]) ? ' target="_blank" rel="noopener"' : "") + ">" + esc(x[0]) + (/^http/.test(x[1]) ? " ↗" : "") + "</a>"; }).join(" · ") + "</td></tr>" : "") +
        "</tbody></table></div>";
    }
    app.innerHTML = '<div class="ct">' +
      '<h1 class="page-title">전산세무 1급 계획</h1>' +
      '<div class="ct-top"><div class="ct-dday"><span>4/3(토) 시험까지</span><b>' + (dd > 0 ? "D-" + dd : dd === 0 ? "D-DAY" : "시험 끝") + '</b></div>' +
      '<div class="ct-dates">' + CTS.dates.map(function (x) { return "<span><em>" + x[0] + "</em> " + x[1] + "</span>"; }).join("") + "</div>" +
      '<div class="ct-prog">진행 <b>' + done + "/" + total + '</b><span class="ct-bar"><i style="width:' + Math.round(done / total * 100) + '%"></i></span></div></div>' +
      '<div class="cal-head"><button type="button" class="btn ghost sm" id="calPrev"' + (mi <= 0 ? " disabled" : "") + '>‹ 이전 달</button><b>' + y + "년 " + (m + 1) + '월</b><button type="button" class="btn ghost sm" id="calNext"' + (mi >= months.length - 1 ? " disabled" : "") + '>다음 달 ›</button>' +
      (ctsMonth !== today.slice(0, 7) && months.indexOf(today.slice(0, 7)) !== -1 ? '<button type="button" class="btn ghost sm" id="calToday">이번 달</button>' : "") + "</div>" +
      '<div class="cal"><div class="cw">일</div><div class="cw">월</div><div class="cw">화</div><div class="cw">수</div><div class="cw">목</div><div class="cw">금</div><div class="cw">토</div>' + cells + "</div>" +
      '<p class="muted ct-s">진한 띠는 수강, 줄무늬 띠는 실습이에요. 띠를 누르면 아래에 그 단계가 보여요. 하루 1시간·주 5시간 기준, 밀리면 설 이후·기출 기간에서 채워요.</p>' +
      det +
      '<div class="ct-two"><div><h2 class="ct-h">배점 · 공부 비중</h2><table class="ct-t"><thead><tr><th>구분</th><th>과목</th><th>배점</th><th>공부 비중</th></tr></thead><tbody>' +
      CTS.score.map(function (r) { return "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td><td>" + r[2] + "</td><td>" + r[3] + "</td></tr>"; }).join("") +
      '</tbody></table><p class="muted ct-s">이론 30 + 실무 70 = 100점, <b>70점 이상 합격</b>. 출처: <a href="' + CTS.src + '" target="_blank" rel="noopener">한국세무사회 시험 개요</a></p></div>' +
      '<div><h2 class="ct-h">단계별 강의</h2><table class="ct-t"><thead><tr><th>단계</th><th>강의</th></tr></thead><tbody>' +
      CTS.links.map(function (r) { return "<tr><td>" + r[0] + "</td><td>" + r[1].map(function (x) { return '<a href="' + x[1] + '"' + (/^http/.test(x[1]) ? ' target="_blank" rel="noopener"' : "") + ">" + esc(x[0]) + (/^http/.test(x[1]) ? " ↗" : "") + "</a>"; }).join("<br>") + "</td></tr>"; }).join("") +
      "</tbody></table></div></div>" +
      '<div class="ask-row ct-bk"><button type="button" class="btn ghost sm" id="ctExport">체크 백업 내려받기</button><label class="btn ghost sm" for="ctImport">백업 불러오기</label><input type="file" id="ctImport" accept=".json" hidden><span class="muted" id="ctMsg" role="status"></span></div></div>';
    var go = function (n) { ctsMonth = months[mi + n]; viewCts1(); };
    document.getElementById("calPrev").onclick = function () { go(-1); };
    document.getElementById("calNext").onclick = function () { go(1); };
    if (document.getElementById("calToday")) document.getElementById("calToday").onclick = function () { ctsMonth = today.slice(0, 7); viewCts1(); };
    app.querySelectorAll(".cal [data-k]").forEach(function (el) {
      el.onclick = function (e) {
        e.stopPropagation(); if (!+el.dataset.k) return; ctsSel = +el.dataset.k; viewCts1();
        var c = app.querySelector(".cdet"); if (c && window.innerWidth <= 760) c.scrollIntoView({ behavior: "smooth", block: "nearest" });
      };
    });
    app.querySelectorAll("[data-ck]").forEach(function (el) {
      el.onchange = function () { if (el.checked) ck[el.dataset.ck] = today; else delete ck[el.dataset.ck]; store(CTS_KEY, JSON.stringify(ck)); viewCts1(); };
    });
    document.getElementById("ctExport").onclick = function () {
      var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ type: "cts1-check", check: ck }, null, 1)], { type: "application/json" }));
      a.download = "숫자곳간_전산세무1급_체크_" + today + ".json"; a.click(); document.getElementById("ctMsg").textContent = "백업 파일을 내려받았어요.";
    };
    document.getElementById("ctImport").onchange = function () {
      var f = this.files[0]; if (!f) return; var rd = new FileReader();
      rd.onload = function () { try { var x = JSON.parse(rd.result); if (!x || x.type !== "cts1-check") throw 0; store(CTS_KEY, JSON.stringify(x.check || {})); viewCts1(); document.getElementById("ctMsg").textContent = "불러왔어요."; } catch (e) { document.getElementById("ctMsg").textContent = "전산세무 체크 백업 파일이 아니에요."; } };
      rd.readAsText(f);
    };
  }

  /* 도구함 (2026-12-30): 업무 도구를 묶음별로 모아 찾고 바로 열기. 주소(#/...)와 각 도구의 저장값은 그대로. pc: 인터넷판에서는 숨김 */
  var TOOLS = [
    { g: "연말정산", items: [
      { k: "taxcalc", i: "🧮", t: "연말정산 계산기", d: "급여·가족·카드로 결정세액과 환급 미리 보기, 맞벌이 부부 비교", w: "간소화 환급 결정세액 부부" },
      { k: "yearend", i: "📝", t: "연말정산 체크리스트", d: "근로자에게 받을 서류와 소득·세액공제 항목 점검", w: "질문지 서류 공제" } ] },
    { g: "급여 · 인건비", items: [
      { k: "payroll", i: "💰", t: "급여 및 4대보험 계산기", d: "월급에서 4대보험·원천세를 빼고 실수령액 계산", w: "실수령 국민연금 건강보험 고용보험 원천세" },
      { k: "payreport", i: "📈", t: "인건비 리포트", d: "거래처에 매달 보내는 인건비 보고서, PDF 2쪽", w: "급여 보고 PDF" } ] },
    { g: "법인세", items: [
      { k: "corp", i: "🧾", t: "법인세 검토 체크리스트", d: "회사·사업연도별 공통 규칙 점검, 분개장 넣어 바로 확인", w: "분개장 결산 검토", pc: 1 } ] },
    { g: "계획", items: [
      { k: "calculator", i: "🗓", t: "만들 기능 · 계획표", d: "앞으로 만들 기능 목록과 달별 계획표", w: "계획표 아이디어" } ] }
  ];
  function viewTools() {
    var web = !/^file:/.test(location.href);
    app.innerHTML = '<h1 class="page-title">도구함</h1><p class="page-sub">필요한 도구를 찾아 누르면 바로 열려요. 거래처 현황·자료 자동 수집은 왼쪽 \'거래처 자료\'에 있어요.</p>' +
      '<div class="tb-search"><input type="search" id="tbQ" placeholder="🔎 도구 찾기 (예: 연말정산, 급여, 홈택스)" aria-label="도구 찾기"></div>' +
      '<div id="tbList"></div>';
    function draw(q) {
      q = (q || "").replace(/\s+/g, "").toLowerCase();
      var hit = function (x) { return !q || (x.t + x.d + (x.w || "") + (x.g || "")).replace(/\s+/g, "").toLowerCase().indexOf(q) !== -1; };
      var html = TOOLS.map(function (grp) {
        var its = grp.items.filter(function (x) { return !(web && x.pc) && hit({ t: x.t, d: x.d, w: x.w, g: grp.g }); });
        if (!its.length) return "";
        return '<h2 class="tb-g">' + esc(grp.g) + '</h2><div class="tb-grid">' + its.map(function (x) {
          return '<a class="tb-item" href="#/' + x.k + '"><span class="tb-ico">' + x.i + '</span><span class="tb-txt"><b>' + esc(x.t) + '</b><span>' + esc(x.d) + "</span></span></a>";
        }).join("") + "</div>";
      }).join("");
      var soon = PLANNED.filter(function (x) { return hit({ t: x.t, d: x.li.join(" "), w: "", g: "다음에 만들 도구" }); });
      if (soon.length) html += '<h2 class="tb-g">다음에 만들 도구</h2><div class="tb-grid">' + soon.map(function (x) {
        return '<a class="tb-item tb-soon" href="#/calculator"><span class="tb-ico">⏳</span><span class="tb-txt"><b>' + esc(x.t) + '</b><span>' + esc(x.li[0]) + "</span></span></a>";
      }).join("") + "</div>";
      document.getElementById("tbList").innerHTML = html || '<p class="muted">찾는 도구가 없어요. 다른 말로 찾아보세요.</p>';
    }
    var qi = document.getElementById("tbQ");
    qi.oninput = function () { draw(qi.value); };
    draw("");
  }
  function viewCalculator() {
    app.innerHTML = '<h1 class="page-title">만들 기능 · 계획표</h1><p class="page-sub">질문함에 남긴 아이디어를 모아 둔 목록이에요. 클로드에게 "급여 계산기 만들어 줘"처럼 말하면 하나씩 만들어 이 자리에 붙여요. 입력한 숫자는 저장하지 않고 화면에서만 계산하게 만들어요.</p>' +
      planCard() +
      '<div class="card"><b>이미 만든 것</b> <span class="muted">도구함에서 바로 열 수 있어요</span><p style="margin:8px 0 0">' +
      [["taxcalc", "연말정산 계산기"], ["yearend", "연말정산 체크리스트"], ["payroll", "급여 및 4대보험 계산기"], ["payreport", "인건비 리포트"], ["corp", "법인세 검토 체크리스트"], ["collect", "자료 자동 수집"]].map(function (x) {
        return '<a class="pill" style="margin:0 6px 6px 0;display:inline-block" href="#/' + x[0] + '">✓ ' + x[1] + "</a>"; }).join("") + "</p></div>" +
      PLANNED.map(function (x) {
        return '<div class="card placeholder"><b>' + esc(x.t) + '</b> <span class="pill soon">만들 예정</span> <span class="muted">' + esc(x.d) + '</span><ul>' +
          x.li.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul></div>";
      }).join("");
    planBind();
  }

  /* ---------- 질문 남기기 ----------
     사이트는 서버가 없어서 질문을 이 브라우저(localStorage)에 모아 둬요. PC와 휴대폰은 따로 모여요.
     '클로드에게 보낼 질문 복사'로 복사해 대화창에 붙이면, 답은 강의의 '내 질문' 탭이나 사전에 들어와요. */
  var ASK_KEY = "my-questions";
  var ASK_URL = "https://claude.ai/artifact/BozdmExwUqPrC526bARYzG";  /* 모든 기기에서 같이 쓰는 Claude 질문함 */
  function askLoad() { try { return JSON.parse(store(ASK_KEY) || "[]") || []; } catch (e) { return []; } }
  function askSave(list) { store(ASK_KEY, JSON.stringify(list)); }
  function askNorm(s) { return String(s || "").replace(/[\s?.!,·~"'()]/g, "").slice(0, 18); }
  function askAnswered(q) {
    var key = askNorm(q.text);
    if (!key) return null;
    for (var i = 0; i < LECTURES.length; i++) {
      var l = LECTURES[i], hit = l.my && notesList(l, "my").filter(function (x) { return askNorm(x.q).indexOf(key) !== -1 || key.indexOf(askNorm(x.q)) === 0 && askNorm(x.q).length > 8; })[0];
      if (hit) return { href: lecHref(l, hit.id), label: lecLabel(l) + " · 내 질문" };
    }
    return null;
  }
  function askButton(type, id, label) {
    return '<a class="btn ghost ask-btn" href="' + ASK_URL + '" target="_blank" rel="noopener" title="' + esc(label) + ' 질문은 질문함에 \'' + esc(label) + '\'로 적어 주세요">✍ 질문 남기기 ↗</a>';
  }
  function askForm(type, id, label) {
    return '<div class="card ask-form"><label for="askText"><b>질문 남기기</b> <span class="muted">' + esc(label || "일반 질문") + '</span></label>' +
      '<textarea id="askText" rows="3" placeholder="궁금한 점을 적어 두세요. 나중에 클로드에게 한꺼번에 물어봐요."></textarea>' +
      '<div class="ask-row"><button class="btn" type="button" id="askSave">저장</button>' + (type === "free" ? "" : '<a class="btn ghost" href="#/ask">내 질문함 보기</a>') + '<span class="muted" id="askMsg" role="status"></span></div></div>';
  }
  function bindAskForm(host, type, id, label) {
    host.querySelector("#askSave").onclick = function () {
      var t = host.querySelector("#askText").value.trim();
      if (!t) { host.querySelector("#askText").focus(); return; }
      var list = askLoad();
      list.push({ id: Date.now().toString(36), text: t, type: type, ref: id, label: label, at: new Date().toISOString().slice(0, 10) });
      askSave(list);
      host.querySelector("#askText").value = "";
      host.querySelector("#askMsg").textContent = "저장했어요 (질문함 " + list.length + "개)";
      if (location.hash.indexOf("#/ask") === 0) viewAsk();
    };
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button.ask-btn");
    if (!b) return;
    var old = document.querySelector(".ask-slot");
    if (old) { old.remove(); return; }
    var slot = document.createElement("div"); slot.className = "ask-slot";
    slot.innerHTML = askForm(b.dataset.askType, b.dataset.askId, b.dataset.askLabel);
    b.insertAdjacentElement("afterend", slot);
    bindAskForm(slot, b.dataset.askType, b.dataset.askId, b.dataset.askLabel);
    slot.querySelector("textarea").focus();
  });
  function askHref(q) {
    if (q.type === "lecture") { var l = LECTURES.filter(function (x) { return x.id === q.ref; })[0]; return l ? lecHref(l) : ""; }
    if (q.type === "dict") return "#/dict/" + encodeURIComponent(q.ref);
    return "";
  }
  function askCopyText(list) {
    return "곳간 질문함에서 보낸 질문이에요. axtax(현행 조문·국세청 해석)로 답을 찾아 강의는 '내 질문' 탭(.my.md), 사전은 해당 항목에 넣어 주세요.\n\n" +
      list.map(function (q, i) { return (i + 1) + ". [" + (q.label || "일반") + "] " + q.text; }).join("\n");
  }
  /* 예전 방식(이 브라우저에만 저장)으로 남은 질문 정리 화면. 새 질문은 모두 공용 질문함(ASK_URL)으로. */
  function viewAsk() {
    var list = askLoad();
    app.innerHTML = '<h1 class="page-title">예전 질문 정리</h1>' +
      '<div class="card ask-form"><b>질문은 이제 한 곳, 질문함에만 모여요</b><p class="muted" style="margin:0">노트북·PC·휴대폰 어디서 적어도 같은 목록이 보이고, 답이 달리면 \'답변 완료\'로 바뀌어요.</p>' +
      '<p style="margin:0"><a class="btn" href="' + ASK_URL + '" target="_blank" rel="noopener">질문함 열기 ↗</a></p></div>' +
      (list.length ?
        '<h2 class="section-h">이 기기에만 남은 예전 질문 <span class="muted">' + list.length + '</span></h2>' +
        '<p class="muted">예전 방식으로 이 브라우저에만 저장된 질문이에요. 클로드에게 이미 보냈다면 비워 주세요. 아직 안 보냈다면 복사해서 보내거나 질문함에 다시 적어 주세요.</p>' +
        '<div class="ask-row" style="margin-bottom:12px"><button class="btn ghost" type="button" id="askCopy">복사</button><button class="btn ghost" type="button" id="askClear">모두 비우기</button><span class="muted" id="askCopyMsg" role="status"></span></div>' +
        '<textarea id="askCopyBox" class="ask-copybox" readonly hidden></textarea>' +
        list.map(function (q) { return '<div class="card ask-item"><div><p class="ask-q">' + esc(q.text) + '</p><p class="muted">' + esc(q.label || "일반 질문") + " · " + esc(q.at || "") + "</p></div></div>"; }).join("")
        : '<p class="muted">이 기기에 남은 예전 질문은 없어요.</p>');
    var cp = document.getElementById("askCopy");
    if (cp) cp.onclick = function () {
      var text = askCopyText(list), msg = document.getElementById("askCopyMsg"), box = document.getElementById("askCopyBox");
      function fallback() { box.hidden = false; box.value = text; box.focus(); box.select(); msg.textContent = "아래 글을 길게 눌러 복사해 주세요."; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { msg.textContent = "복사했어요."; }, fallback);
      else fallback();
    };
    var cl = document.getElementById("askClear");
    if (cl) cl.onclick = function () {
      if (cl.dataset.step !== "1") { cl.dataset.step = "1"; cl.textContent = "정말 비울까요?"; return; }
      askSave([]); viewAsk();
    };
  }

  /* ---------- 자료 자동 수집: 거래처 폴더에 모인 홈택스 자료 현황 ----------
     원본: data/collected.js (tools/scan_collect.py 가 거래처 폴더를 훑어 만들어요, 이 PC에만 있음) */
  var colState = { tab: "vat", q: "", year: "", per: "", onlyHave: false, gone: false, sort: "", dir: 1, flt: {}, open: "" };
  function loadCollected(cb) {
    if (window.COLLECTED) { cb(true); return; }
    var sc = document.createElement("script");
    sc.src = "data/collected.js?" + Date.now();
    sc.onload = function () { cb(!!window.COLLECTED); };
    sc.onerror = function () { cb(false); };
    document.head.appendChild(sc);
  }
  function viewCollect() {
    app.innerHTML = '<h1 class="page-title">자료 자동 수집</h1><p class="page-sub">불러오는 중이에요…</p>';
    loadClients(function () { loadCollected(function (ok) {
      if (!ok) {
        app.innerHTML = '<h1 class="page-title">자료 자동 수집</h1>' +
          '<div class="card placeholder"><b>이 화면은 내 PC의 곳간에서만 열려요.</b><p class="muted" style="margin:6px 0 0">거래처 자료 목록은 인터넷(휴대폰용 곳간)에 올리지 않아요. PC에서 바탕화면 \'숫자곳간(PC)\' 아이콘으로 열고, 처음 한 번은 \'나의 업무 노트\' 폴더의 <b>수집자료_새로고침.bat</b> 을 실행해 주세요.</p></div>';
        return;
      }
      collectMain();
    }); });
  }
  function shortName(n) {   /* '2026년 1기 확정 신용카드 판매대행 매출자료_상호.xls' → '신용카드 판매대행 매출자료' */
    return String(n).replace(/\.[^.]+$/, "").replace(/^\d{4}년\s*[12]기\s*(예정|확정)\s*(부가가치세\s*)?/, "").replace(/_[^_]*$/, "");
  }
  function collectMain() {
    var C = window.COLLECTED, st = colState, items = C.items.slice();
    var cl = window.CLIENTS ? allClients() : [];
    var byCode = {}, byName = {};
    Object.keys(C.clients).forEach(function (k) { byCode[k] = C.clients[k]; byName[String(C.clients[k].name).replace(/\s|\(주\)|㈜|주식회사/g, "")] = k; });
    var rows = [], used = {};
    cl.forEach(function (c) {
      var k = c.code && byCode[c.code] ? c.code : byName[String(c.name).replace(/\s|\(주\)|㈜|주식회사/g, "")];
      if (k) used[k] = 1;
      rows.push({ code: c.code || k || "", name: c.name, type: c.type || "", vat: c.vat || "", status: c.status, id: c.id, col: k ? byCode[k] : null });
    });
    Object.keys(byCode).forEach(function (k) { if (!used[k]) rows.push({ code: k, name: byCode[k].name, type: "", vat: "", status: "", id: "", col: byCode[k] }); });
    var novat = C.novat || [], nNovat = rows.length;
    rows = rows.filter(function (r) { return novat.indexOf(String(r.code)) === -1; });   /* 부가세 해당없음(면세) 거래처는 뺀다 (사람 2026-12-16) */
    nNovat -= rows.length;
    rows.sort(function (a, b) { return String(a.code || "~").localeCompare(String(b.code || "~")); });
    /* 연도·기간 목록 */
    var years = {}, now = new Date(), cy = now.getFullYear();
    years[cy] = 1;
    rows.forEach(function (r) { if (r.col) Object.keys(r.col.vat).forEach(function (k) { years[k.slice(0, 4)] = 1; }); });
    var yl = Object.keys(years).sort().reverse(), PERS = ["1기 예정", "1기 확정", "2기 예정", "2기 확정"];
    if (!st.year || !years[st.year]) {
      var latest = "";
      rows.forEach(function (r) { if (r.col) Object.keys(r.col.vat).forEach(function (k) { var kk = k.slice(0, 4) + PERS.indexOf(k.slice(5)); if (kk > latest) latest = kk; }); });
      if (latest) { st.year = latest.slice(0, 4); st.per = PERS[+latest.slice(4)]; }
      else { st.year = String(cy); st.per = PERS[Math.max(0, Math.floor(now.getMonth() / 3) - 1)] || PERS[0]; }
    }
    var key = st.year + "-" + st.per;
    var hasEtc = rows.some(function (r) { var p = r.col && r.col.vat[key]; return p && p.items["99"]; });
    if (hasEtc) items.push({ no: "99", label: "기타 파일" });
    /* 예정고지(부과) 칸: 그 기간 폴더에 '예정고지(부과)대상자.xlsx' 가 있는 거래처가 하나라도 있으면 보여요 */
    var YJ = [["reason", "예정고지<br>제외사유"], ["duty", "신고의무<br>여부"], ["btype", "사업자<br>유형"], ["supply", "직전 과세기간<br>공급가액 합계액"], ["tax", "예정고지<br>세액"]];
    var hasYj = rows.some(function (r) { var p = r.col && r.col.vat[key]; return p && p.yj; });
    function money(v) { var n = String(v || "").replace(/[^\d-]/g, ""); return n && n !== "-" ? Number(n).toLocaleString("ko-KR") : (v || "-"); }
    function yjCells(r) {
      if (!hasYj) return "";
      var p = r.col && r.col.vat[key], y = p && p.yj;
      if (!y) return YJ.map(function () { return '<td class="co-cell">-</td>'; }).join("");
      if (y.error) return '<td class="co-cell" colspan="' + YJ.length + '" title="' + esc(y.error) + '">확인 필요</td>';
      return YJ.map(function (c) {
        var v = y[c[0]] || "";
        var isNum = /\d/.test(String(v));
        if (c[0] === "supply") return isNum ? '<td class="co-num">' + esc(money(v)) + "</td>" : '<td class="co-cell">-</td>';
        if (c[0] === "tax") return '<td class="' + (isNum ? "co-num" : "co-cell") + '"><a href="' + esc(y.file.url) + '" target="_blank" rel="noopener" title="' + esc(y.file.name) + '">' + esc(isNum ? money(v) : "-") + "</a></td>";
        return '<td class="co-txt">' + esc(v || "-") + "</td>";
      }).join("");
    }
    /* 검증(통합조회 ↔ 받은 파일) 결과: 칸별 [칸, 결과, 메모] — 금액은 없다 */
    function vfOf(r) { var p = r.col && r.col.vat[key]; return p && p.vf ? p.vf : null; }
    function vfState(r) { var v = vfOf(r); if (!v) return "검증 없음"; var bad = v.rows.filter(function (x) { return x[1] === "불일치" && !x[3]; }).length, un = v.rows.filter(function (x) { return x[1] !== "일치" && x[1] !== "불일치" && !x[3]; }).length, why = v.rows.filter(function (x) { return x[3]; }).length; return bad ? "불일치 있음" : un ? "확인 못 한 칸 있음" : why ? "사유 확인됨" : "모두 일치"; }
    /* 엑셀처럼 거르기 (사람 요청 2026-12-16): 머리 칸 ▾ 를 눌러 값을 골라 같은 것끼리만 본다 */
    function fval(r, k) {
      if (k === "type") return r.type || "(빈 값)";
      if (k === "vat") return r.vat || "(빈 값)";
      if (k === "vf") return vfState(r);
      var y = r.col && r.col.vat[key] && r.col.vat[key].yj;
      var v = y && !y.error ? String(y[k] || "") : "";
      return v && v !== "-" ? v : "(빈 값)";
    }
    var q = st.q.toLowerCase().replace(/-/g, "");
    var base = rows.filter(function (r) {
      if (!st.gone && r.status === "수임해지") return false;
      if (q && [r.name, r.code].join(" ").toLowerCase().indexOf(q) === -1) return false;
      if (st.onlyHave && !(r.col && r.col.vat[key])) return false;
      return true;
    });
    var FK = ["type", "vat", "reason", "duty", "btype", "vf"];
    Object.keys(st.flt).forEach(function (k) { if (FK.indexOf(k) === -1 || !st.flt[k] || !st.flt[k].length) delete st.flt[k]; });
    var shown = base.filter(function (r) { return Object.keys(st.flt).every(function (k) { return st.flt[k].indexOf(fval(r, k)) !== -1; }); });
    function fbtn(k) {
      var on = st.flt[k] && st.flt[k].length;
      var vals = {}; base.forEach(function (r) { var v = fval(r, k); vals[v] = (vals[v] || 0) + 1; });
      var list = Object.keys(vals).sort(function (a, b) { return a === "(빈 값)" ? 1 : b === "(빈 값)" ? -1 : a.localeCompare(b, "ko"); });
      return '<details class="co-flt' + (on ? " on" : "") + '" data-f="' + k + '"' + (st.open === k ? " open" : "") + '><summary title="같은 값끼리 거르기" aria-label="거르기">▾</summary><div class="co-fpop">' +
        '<label class="co-fall"><input type="checkbox" data-fall="' + k + '"' + (on ? "" : " checked") + "> (모두)</label>" +
        list.map(function (v) { return '<label><input type="checkbox" data-fv="' + esc(v) + '"' + (!on || st.flt[k].indexOf(v) !== -1 ? " checked" : "") + "> " + esc(v) + ' <span class="muted">' + vals[v] + "</span></label>"; }).join("") +
        "</div></details>";
    }
    /* 정렬 (사람 요청 2026-12-14): 머리 칸을 누르면 그 칸으로 정렬, 한 번 더 누르면 반대로 */
    function sortVal(r, k) {
      var y = r.col && r.col.vat[key] && r.col.vat[key].yj;
      if (k === "code") return r.code || "~";
      if (k === "name") return r.name || "";
      if (k === "type") return r.type || "~";
      if (k === "vat") return r.vat || "~";
      if (k === "vf") return ["불일치 있음", "확인 못 한 칸 있음", "사유 확인됨", "모두 일치", "검증 없음"].indexOf(vfState(r));
      var v = y && !y.error ? String(y[k] || "") : "";
      if (k === "supply" || k === "tax") { var n = Number(v.replace(/[^\d-]/g, "")); return /\d/.test(v) ? n : -Infinity; }
      return v && v !== "-" ? v : "~";
    }
    if (st.sort) shown.sort(function (a, b) {
      var x = sortVal(a, st.sort), y2 = sortVal(b, st.sort);
      var c = typeof x === "number" && typeof y2 === "number" ? x - y2 : String(x).localeCompare(String(y2), "ko");
      return (c || String(a.code).localeCompare(String(b.code))) * st.dir;
    });
    function sth(k, label, cls) {
      var on = st.sort === k;
      return '<th rowspan="2" class="co-sort' + (cls ? " " + cls : "") + (on ? " on" : "") + '" data-sort="' + k + '" title="눌러서 정렬">' + label + '<span class="co-arrow">' + (on ? (st.dir > 0 ? " ▲" : " ▼") : " ↕") + "</span>" + (FK.indexOf(k) !== -1 ? fbtn(k) : "") + "</th>";
    }
    var nO = 0, nNone = 0, nHave = 0;
    shown.forEach(function (r) { var p = r.col && r.col.vat[key]; if (!p) return; nHave++; items.forEach(function (it) { if (p.items[it.no]) nO++; else if (p.none.indexOf(it.no) !== -1) nNone++; }); });
    function vmark(r, no) {
      var v = vfOf(r), x = v && v.rows.filter(function (z) { return z[0] === no; })[0];
      if (!x) return "";
      if (x[1] === "일치") return '<span class="co-v ok" title="통합조회와 일치">✓</span>';
      if (x[3]) return '<span class="co-v why" title="' + esc(x[1] + " — 사유 확인됨: " + x[3]) + '">✓</span>';
      if (x[1] === "불일치") return '<span class="co-v bad" title="통합조회와 불일치: ' + esc(x[2]) + '">!</span>';
      return '<span class="co-v un" title="' + esc(x[1] + " " + x[2]) + '">?</span>';
    }
    function vfCell(r) {
      var v = vfOf(r);
      if (!v) return '<td class="co-cell"><span class="muted">-</span></td>';
      var ok = v.rows.filter(function (x) { return x[1] === "일치"; }).length, why = v.rows.filter(function (x) { return x[1] !== "일치" && x[3]; }).length, bad = v.rows.filter(function (x) { return x[1] !== "일치" && !x[3]; });
      var cls = bad.some(function (x) { return x[1] === "불일치"; }) ? "bad" : bad.length ? "un" : why ? "why" : "ok";
      return '<td class="co-cell co-vf"><details class="co-multi"><summary class="co-vs ' + cls + '">' + (cls === "ok" ? "✓ " + ok + "칸 일치" : cls === "why" ? "✓ 일치 " + ok + " · 사유 " + why : (cls === "bad" ? "! " : "? ") + bad.length + "칸 확인") + '</summary><div class="co-pop co-vpop">' +
        '<b>통합조회 ↔ 받은 파일</b><small class="muted">' + esc(v.at) + "</small>" +
        v.rows.map(function (x) { return '<div class="co-vr ' + (x[1] === "일치" ? "ok" : x[3] ? "why" : x[1] === "불일치" ? "bad" : "un") + '"><span>' + esc((DISP[x[0]] || x[0]) + ". " + (SHORT[x[0]] || "")) + "</span><span>" + esc(x[1]) + (x[2] && x[1] !== "일치" ? " · " + esc(x[2]) : "") + (x[3] ? "<br>사유: " + esc(x[3]) : "") + "</span></div>"; }).join("") +
        '<a href="' + esc(v.url) + '" target="_blank" rel="noopener">금액까지 보기 (PC 파일)</a></div></details></td>';
    }
    function cell(r, it) {
      var p = r.col && r.col.vat[key];
      if (!p) return '<td class="co-cell">-</td>';
      var f = p.items[it.no];
      if (f && f.length > 1) return '<td class="co-cell co-o"><details class="co-multi"><summary title="' + esc(f.map(function (x) { return x.name; }).join("\n")) + '">O<small>×' + f.length + '</small></summary><div class="co-pop">' +
        f.map(function (x) { return '<a href="' + esc(x.url) + '" target="_blank" rel="noopener" title="' + esc(x.name) + '">' + esc(shortName(x.name)) + "</a>"; }).join("") + "</div></details></td>";
      if (f) return '<td class="co-cell co-o"><a href="' + esc(f[0].url) + '" target="_blank" rel="noopener" title="' + esc(f[0].name) + '">O</a>' + vmark(r, it.no) + "</td>";
      if (p.none.indexOf(it.no) !== -1) return '<td class="co-cell co-none">없음</td>';
      return '<td class="co-cell">-</td>';
    }
    /* 칸 묶음 (사람 요청 2026-12-14): 매출을 앞, 매입을 뒤, 신고·납부 참고자료를 끝에. 묶음 안 이름은 짧게 한 줄로 */
    var GROUPS = [["매출", "sales", ["05", "07", "09", "10", "11", "12"]], ["매입", "buy", ["06", "08", "13", "14", "17"]], ["신고·납부 참고", "etc", ["19", "01", "18", "15", "16", "99"]]];
    var SHORT = { "05": "전자세금계산서", "07": "전자계산서", "09": "신용카드", "10": "수출실적", "11": "구매확인서", "12": "현금영수증",
      "06": "전자세금계산서", "08": "전자계산서", "13": "현금영수증", "14": "사업용카드", "17": "화물복지카드",
      "19": "통합조회", "01": "신고도움", "18": "성실신고 안내", "15": "매입자납부", "16": "카드사 대리납부", "99": "기타 파일" };
    var byNo = {}; items.forEach(function (it) { byNo[it.no] = it; });
    var cols = [], grpHead = "";
    GROUPS.forEach(function (g) {
      var mine = g[2].filter(function (n) { return byNo[n]; }).map(function (n) { var it = byNo[n]; delete byNo[n]; return { no: n, label: it.label, g: g[1] }; });
      if (!mine.length) return;
      cols = cols.concat(mine);
      grpHead += '<th class="co-g co-g-' + g[1] + '" colspan="' + mine.length + '">' + g[0] + "</th>";
    });
    Object.keys(byNo).forEach(function (n) { cols.push({ no: n, label: byNo[n].label, g: "etc" }); });
    items = cols;
    /* 화면 번호 (사람 요청 2026-12-16, (가)): 묶음 순서대로 1,2,3… 원래 칸 번호는 마우스를 올리면 보인다 */
    var DISP = {}; items.forEach(function (it, i) { DISP[it.no] = String(i + 1); });
    var TABS = [["vat", "부가가치세 홈택스 자료"], ["corp", "법인세 홈택스 자료"], ["inc", "종소세 홈택스 자료"], ["ins", "4대보험 고지내역"]];
    app.innerHTML = '<h1 class="page-title">자료 자동 수집</h1>' +
      '<p class="page-sub">거래처 폴더에 모인 홈택스 자료를 거래처·기간별로 확인하고 바로 열어요. 칸의 O를 누르면 파일이, 상호를 누르면 그 거래처 폴더가 열려요.</p>' +
      '<div class="co-tabs">' + TABS.map(function (t) { return t[0] === "vat" ? '<span class="co-tab on">' + t[1] + "</span>" : '<span class="co-tab off" title="준비 중">' + t[1] + ' <small>준비 중</small></span>'; }).join("") + "</div>" +
      '<div class="card co-filter"><label>거래처 <input id="coQ" placeholder="상호 또는 코드" value="' + esc(st.q) + '"></label>' +
      '<label>연도 <select id="coY">' + yl.map(function (y) { return "<option" + (y === st.year ? " selected" : "") + ">" + y + "</option>"; }).join("") + "</select></label>" +
      '<label>기간 <select id="coP">' + PERS.map(function (p) { return "<option" + (p === st.per ? " selected" : "") + ">" + p + "</option>"; }).join("") + "</select></label>" +
      '<label class="muted"><input type="checkbox" id="coHave"' + (st.onlyHave ? " checked" : "") + "> 자료 폴더 있는 곳만</label>" +
      '<label class="muted"><input type="checkbox" id="coGone"' + (st.gone ? " checked" : "") + "> 수임해지 포함</label></div>" +
      '<p class="muted co-sum">' + esc(st.year + "년 " + st.per) + " · 거래처 " + shown.length + "곳" + (Object.keys(st.flt).length ? ' <a href="#" id="coFltClear">(거르는 중 · 모두 보기)</a>' : "") + " · 자료 폴더 있는 곳 " + nHave + "곳 · O 받음 " + nO + " · 없음 " + nNone +
      (nNovat ? " · 부가세 해당없음 " + nNovat + "곳 뺌" : "") + ' <span class="co-legend">O 받음 · 없음 = 조회했으나 자료 없음 · - 아직 안 함</span></p>' +
      '<div class="co-wrap"><table class="co-table"><thead><tr class="co-r1">' + sth("code", "코드", "co-code") + sth("name", "상호", "co-name") + sth("type", "법인·개인") + sth("vat", "과세유형") +
      (hasYj ? YJ.map(function (c) { return sth(c[0], c[1], "co-h"); }).join("") : "") + '<th rowspan="2">전체</th>' + sth("vf", "통합조회<br>검증", "co-h") + grpHead + '</tr><tr class="co-r2">' +
      items.map(function (it) { return '<th class="co-h co-g-' + it.g + '" title="' + esc("칸 번호 " + it.no + " · " + it.label) + '"><b>' + esc(DISP[it.no]) + "</b><br>" + esc(SHORT[it.no] || it.label) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      (shown.map(function (r) {
        var p = r.col && r.col.vat[key];
        var nm = r.col ? '<a href="' + esc(r.col.folder) + '" target="_blank" rel="noopener" title="거래처 폴더 열기">' + esc(r.name) + "</a>" : esc(r.name) + ' <span class="muted">(폴더 없음)</span>';
        return "<tr" + (r.status === "수임해지" ? ' class="gone"' : "") + "><td class=\"co-code\">" + esc(r.code) + '</td><td class="co-name">' + nm + "</td><td>" + esc(r.type) + "</td><td>" + esc(r.vat) + "</td>" + yjCells(r) +
          '<td class="co-all">' + (p ? (p.zip ? '<a href="' + esc(p.zip) + '" download title="이 기간 홈택스 제공자료 전체를 zip 하나로 받아요">zip 받기</a> ' : "") +
            '<a href="' + esc(p.folder) + '" target="_blank" rel="noopener" title="폴더 열기" class="co-fold">📁</a>' : '<span class="muted">-</span>') + "</td>" + vfCell(r) +
          items.map(function (it, i) { var c = cell(r, it); return i && items[i - 1].g !== it.g ? c.replace('<td class="', '<td class="co-gs ') : c; }).join("") + "</tr>";
      }).join("") || '<tr><td colspan="' + (6 + items.length + (hasYj ? YJ.length : 0)) + '" class="muted">맞는 거래처가 없어요.</td></tr>') +
      "</tbody></table></div>" +
      '<p class="muted co-foot">목록 만든 때: ' + esc(C.built) + " · 훑은 폴더: " + esc(C.root) + (C.found ? "" : " <b>(폴더를 찾지 못했어요)</b>") +
      "<br>새 자료를 넣은 뒤에는 '나의 업무 노트' 폴더의 <b>수집자료_새로고침.bat</b> 을 실행하면 표가 새로 채워져요. 자료가 없다고 확인된 항목은 그 기간 '홈택스 제공자료' 폴더의 _수집기록.json 으로 '없음'이 표시돼요.</p>";
    function re() { collectMain(); }
    document.getElementById("coQ").oninput = function () { st.q = this.value; var pos = this.selectionStart; re(); var e = document.getElementById("coQ"); e.focus(); try { e.setSelectionRange(pos, pos); } catch (x) {} };
    document.getElementById("coY").onchange = function () { st.year = this.value; re(); };
    document.getElementById("coP").onchange = function () { st.per = this.value; re(); };
    var fc = document.getElementById("coFltClear"); if (fc) fc.onclick = function (e) { e.preventDefault(); st.flt = {}; re(); };
    document.getElementById("coHave").onchange = function () { st.onlyHave = this.checked; re(); };
    document.getElementById("coGone").onchange = function () { st.gone = this.checked; re(); };
    document.querySelectorAll(".co-table th[data-sort]").forEach(function (th) {
      th.onclick = function (e) { if (e.target.closest(".co-flt")) return; var k = th.getAttribute("data-sort"); if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = 1; } re(); };
    });
    document.querySelectorAll(".co-flt").forEach(function (d) {
      var k = d.getAttribute("data-f");
      d.addEventListener("toggle", function () { if (d.open) { st.open = k; document.querySelectorAll(".co-flt[open]").forEach(function (o) { if (o !== d) o.open = false; }); } else if (st.open === k) st.open = ""; });
      d.querySelectorAll("input").forEach(function (inp) {
        inp.onchange = function () {
          if (inp.hasAttribute("data-fall")) { delete st.flt[k]; re(); return; }
          var picked = [].slice.call(d.querySelectorAll("input[data-fv]")).filter(function (x) { return x.checked; }).map(function (x) { return x.getAttribute("data-fv"); });
          var all = d.querySelectorAll("input[data-fv]").length;
          if (picked.length === all) delete st.flt[k]; else st.flt[k] = picked;
          re();
        };
      });
    });
    if (!document.collectOutside) { document.collectOutside = 1; document.addEventListener("click", function (e) { if (!e.target.closest(".co-flt") && colState.open) { colState.open = ""; document.querySelectorAll(".co-flt[open]").forEach(function (o) { o.open = false; }); } }); }
  }


  /* ---------- 법인세 검토 체크리스트 (2026-12-16) ----------
     원본: '숫자곳간 작업\5. 법인세 검토\법인세 검토 공통규칙(…검토판).json' → data/corp_rules.js (수집자료_새로고침 때 만들어짐, 이 PC에만 있음)
     체크 상태는 이 브라우저에 회사·연도별로 저장. 분개장은 브라우저 안에서만 읽고 어디에도 보내지 않는다. */
  var corpS = { tab: "j", co: "", yr: String(new Date().getFullYear() - 1), q: "", only: "", hits: null, fname: "", open: {} };
  var CORP_ST = ["미확인", "해당없음", "문제없음", "조정필요", "확인중"];
  function loadCorpRules(cb) {
    if (window.CORP_RULES) return cb(true);
    var sc = document.createElement("script"); sc.src = "data/corp_rules.js?" + Date.now();
    sc.onload = function () { cb(!!window.CORP_RULES); }; sc.onerror = function () { cb(false); }; document.head.appendChild(sc);
  }
  function corpKey() { return "corp-review:" + (corpS.co || "-") + ":" + corpS.yr; }
  function corpLoad() { try { return JSON.parse(store(corpKey()) || "{}") || {}; } catch (e) { return {}; } }
  function corpSave(o) { store(corpKey(), JSON.stringify(o)); }
  function viewCorp() {
    app.innerHTML = '<h1 class="page-title">법인세 검토 체크리스트</h1><p class="page-sub">불러오는 중이에요…</p>';
    loadCorpRules(function (ok) {
      if (!ok) {
        app.innerHTML = '<h1 class="page-title">법인세 검토 체크리스트</h1><div class="card placeholder"><b>이 화면은 내 PC의 곳간에서만 열려요.</b><p class="muted" style="margin:6px 0 0">회사 검토 규칙은 인터넷(공개 저장소)에 올리지 않아요. PC 곳간에서 열고, 처음 한 번은 \'나의 업무 노트\' 폴더의 <b>수집자료_새로고침.bat</b> 을 실행해 주세요.</p></div>';
        return;
      }
      corpMain();
    });
  }
  function corpRe(src) { try { return src ? new RegExp(src) : null; } catch (e) { return null; } }
  function corpRun(rows) {
    var R = window.CORP_RULES["분개장규칙"] || [], out = {};
    R.forEach(function (r) {
      var acc = corpRe(r["계정이름"]), memo = r["적요"] === "" || r["적요"] == null ? null : corpRe(r["적요"]), ex = corpRe(r["적요제외"]), min = +r["금액이상"] || 0, side = r["쪽"] || "양쪽";
      var codes = (r["계정코드"] || []).map(String), hit = [];
      rows.forEach(function (x) {
        if (codes.length && codes.indexOf(String(x.code)) === -1) return;
        if (acc && !acc.test(x.acc)) return;
        if (memo && !memo.test(x.memo)) return;
        if (ex && x.memo && ex.test(x.memo)) return;
        var amt = side === "차변" ? x.dr : side === "대변" ? x.cr : Math.max(x.dr, x.cr);
        if (!(amt >= min) || !amt) return;
        hit.push(x);
      });
      out[r.ID] = hit;
    });
    return out;
  }
  function corpRead(file, done) {
    loadXlsx(function (ok) {
      if (!ok) return done("엑셀 읽기 도구를 불러오지 못했어요.");
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var wb = XLSX.read(new Uint8Array(rd.result), { type: "array" }), rows = [], found = false;
          wb.SheetNames.forEach(function (sn) {
            var aoa = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: false, defval: "" });
            for (var h = 0; h < Math.min(aoa.length, 15); h++) {
              var head = aoa[h].map(function (x) { return String(x).replace(/\s/g, ""); });
              var f = function (re) { for (var i = 0; i < head.length; i++) if (re.test(head[i])) return i; return -1; };
              var I = { d: f(/^(일자|날짜|전표일자|거래일자|월일)$/), code: f(/^(계정)?코드$/), acc: f(/^(계정과목|계정명|계정|과목)$/), memo: f(/^적요/), dr: f(/^차변/), cr: f(/^대변/), cust: f(/^거래처/) };
              if (I.acc < 0 || I.dr < 0 || I.cr < 0) continue;
              found = true;
              var num = function (v) { var n = parseFloat(String(v).replace(/[^0-9.\-]/g, "")); return isNaN(n) ? 0 : n; };
              for (var r = h + 1; r < aoa.length; r++) {
                var a = aoa[r], acc = String(a[I.acc] || "").trim();
                if (!acc || /^(합계|소계|월계|누계)/.test(acc)) continue;
                rows.push({ d: I.d < 0 ? "" : String(a[I.d]), code: I.code < 0 ? "" : String(a[I.code]).trim(), acc: acc, memo: I.memo < 0 ? "" : String(a[I.memo]).trim(), dr: num(a[I.dr]), cr: num(a[I.cr]), cust: I.cust < 0 ? "" : String(a[I.cust]).trim() });
              }
              break;
            }
          });
          if (!found) return done("머리줄(계정과목·차변·대변)을 찾지 못했어요. 분개장 엑셀이 맞는지 확인해 주세요.");
          done(null, rows);
        } catch (e) { done("파일을 읽지 못했어요."); }
      };
      rd.readAsArrayBuffer(file);
    });
  }
  function corpMain() {
    var C = window.CORP_RULES, st = corpLoad(), S = corpS;
    var TABS = [["j", "분개장 규칙", C["분개장규칙"] || [], C["분개장규칙_설명"]], ["s", "신고서 규칙", C["신고서규칙"] || [], C["신고서규칙_설명"]], ["a", "회계처리 규칙", C["회계처리규칙"] || [], C["회계처리규칙_설명"]]];
    var all = [].concat(TABS[0][2], TABS[1][2], TABS[2][2]);
    var cnt = {}; CORP_ST.forEach(function (k) { cnt[k] = 0; }); all.forEach(function (r) { cnt[(st[r.ID] && st[r.ID].s) || "미확인"]++; });
    var done = all.length - cnt["미확인"];
    var tab = TABS.filter(function (t) { return t[0] === S.tab; })[0];
    var q = S.q.trim();
    var list = tab[2].filter(function (r) {
      var s0 = (st[r.ID] && st[r.ID].s) || "미확인";
      if (S.only === "제안" && !r["제안"]) return false;
      if (S.only && S.only !== "제안" && s0 !== S.only) return false;
      if (S.only === "걸림" && !(S.hits && S.hits[r.ID] && S.hits[r.ID].length)) return false;
      return !q || JSON.stringify(r).indexOf(q) !== -1;
    });
    if (S.only === "걸림") list = tab[2].filter(function (r) { return S.hits && S.hits[r.ID] && S.hits[r.ID].length; });
    function money(v) { return v ? Math.round(v).toLocaleString("ko-KR") : ""; }
    function rule(r) {
      var o = st[r.ID] || {}, s0 = o.s || "미확인", h = S.hits && S.hits[r.ID];
      var meta = [["영역", r["영역"]], ["계정", r["계정이름"]], ["적요", r["적요"]], ["제외", r["적요제외"]], ["금액", r["금액이상"] ? Number(r["금액이상"]).toLocaleString("ko-KR") + "원 이상" : ""], ["쪽", r["쪽"]]].filter(function (m) { return m[1]; });
      var hitHtml = "";
      if (h) {
        var sum = h.reduce(function (a, x) { return a + Math.max(x.dr, x.cr); }, 0);
        hitHtml = '<div class="cr-hit"><button type="button" class="cr-hbtn" data-open="' + esc(r.ID) + '">' + (h.length ? "분개장에서 " + h.length + "줄 걸림 · 합계 " + money(sum) + "원 " + (S.open[r.ID] ? "▲" : "▼") : "분개장에서 걸린 줄 없음") + "</button>" +
          (h.length && S.open[r.ID] ? '<div class="co-wrap cr-tw"><table class="cr-t"><thead><tr><th>일자</th><th>계정</th><th>적요</th><th>거래처</th><th>차변</th><th>대변</th></tr></thead><tbody>' +
            h.slice(0, 300).map(function (x) { return "<tr><td>" + esc(x.d) + "</td><td>" + esc(x.acc) + "</td><td>" + esc(x.memo) + "</td><td>" + esc(x.cust) + '</td><td class="co-num">' + money(x.dr) + '</td><td class="co-num">' + money(x.cr) + "</td></tr>"; }).join("") +
            "</tbody></table>" + (h.length > 300 ? '<p class="muted">처음 300줄만 보여요.</p>' : "") + "</div>" : "") + "</div>";
      }
      return '<div class="card cr-rule cr-' + ({ "문제없음": "ok", "해당없음": "na", "조정필요": "bad", "확인중": "ing" }[s0] || "todo") + '" data-id="' + esc(r.ID) + '">' +
        '<div class="cr-top"><span class="cr-id">' + esc(r.ID) + "</span><b class=\"cr-title\">" + esc(r["제목"]) + "</b>" + (r["제안"] ? '<span class="pill cr-new">Claude 제안</span>' : "") +
        '<select class="cr-st" data-k="s" aria-label="검토 상태">' + CORP_ST.map(function (x) { return "<option" + (x === s0 ? " selected" : "") + ">" + x + "</option>"; }).join("") + "</select></div>" +
        (meta.length ? '<div class="cr-meta">' + meta.map(function (m) { return "<span><i>" + m[0] + "</i> " + esc(m[1]) + "</span>"; }).join("") + "</div>" : "") +
        (r["판단"] ? '<p class="cr-p">' + esc(r["판단"]) + "</p>" : "") +
        ((r["조정"] || r["근거"]) ? '<p class="cr-p muted">' + (r["조정"] ? "조정: " + esc(r["조정"]) : "") + (r["조정"] && r["근거"] ? " · " : "") + (r["근거"] ? "근거: " + esc(r["근거"]) : "") + "</p>" : "") +
        (r["원천세"] ? '<p class="cr-p cr-wht">원천세: ' + esc(r["원천세"]) + "</p>" : "") +
        (r["검토의견"] ? '<p class="cr-p cr-op">검토의견: ' + esc(r["검토의견"]) + "</p>" : "") +
        hitHtml +
        '<input class="cr-memo" data-k="m" placeholder="메모 (판정 근거, 조정 금액 등)" value="' + esc(o.m || "") + '"></div>';
    }
    app.innerHTML = '<h1 class="page-title">법인세 검토 체크리스트</h1>' +
      '<p class="page-sub">공통 규칙을 회사·사업연도별로 하나씩 확인해요. 상태와 메모는 이 PC 브라우저에 저장돼요. 분개장 엑셀을 넣으면 분개장 규칙에 걸리는 줄을 바로 보여 줘요(파일은 브라우저 안에서만 읽고 어디에도 보내지 않아요).</p>' +
      '<div class="card co-filter"><label>회사 <input id="crCo" placeholder="거래처 코드 또는 이름" value="' + esc(S.co) + '"></label><label>사업연도 <input id="crYr" inputmode="numeric" style="width:90px" value="' + esc(S.yr) + '"></label>' +
      '<label>찾기 <input id="crQ" placeholder="제목·계정·조문" value="' + esc(S.q) + '"></label>' +
      '<label>보기 <select id="crOnly"><option value="">전체</option>' + CORP_ST.map(function (x) { return "<option" + (S.only === x ? " selected" : "") + ">" + x + "</option>"; }).join("") + '<option value="제안"' + (S.only === "제안" ? " selected" : "") + '>Claude 제안만</option>' + (S.hits ? '<option value="걸림"' + (S.only === "걸림" ? " selected" : "") + ">분개장에 걸린 규칙만</option>" : "") + "</select></label>" +
      '<label class="btn ghost cr-file">분개장 엑셀 넣기<input type="file" id="crFile" accept=".xlsx,.xls,.csv" hidden></label><span class="muted" id="crMsg">' + (S.fname ? esc(S.fname) + " 검사함" : "") + "</span></div>" +
      '<div class="cr-prog"><div class="cr-bar"><span style="width:' + (all.length ? Math.round(done / all.length * 100) : 0) + '%"></span></div><span>' + done + " / " + all.length + "개 확인 · " +
        ["조정필요", "확인중", "문제없음", "해당없음"].map(function (k) { return k + " " + cnt[k]; }).join(" · ") + "</span></div>" +
      '<div class="co-tabs">' + TABS.map(function (t) { return '<button type="button" class="co-tab' + (t[0] === S.tab ? " on" : "") + '" data-tab="' + t[0] + '">' + t[1] + " <small>" + t[2].length + "</small></button>"; }).join("") + "</div>" +
      (tab[3] ? '<p class="muted cr-desc">' + esc(tab[3]) + "</p>" : "") +
      (C["검토요약"] && S.tab === "j" ? '<div class="card cr-sumop"><b>검토 의견 요약 (Claude, 사람 확인 전)</b><ul>' + C["검토요약"].map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>" : "") +
      (list.map(rule).join("") || '<p class="muted">맞는 규칙이 없어요.</p>') +
      '<p class="muted co-foot">규칙 파일: ' + esc(C["_파일"] || "") + " · 판: " + esc(C["판"] || "") + "<br>규칙을 고치려면 '숫자곳간 작업\\5. 법인세 검토' 의 JSON 을 고친 뒤 수집자료_새로고침.bat 을 실행하세요.</p>";
    function re() { var y = window.scrollY; corpMain(); window.scrollTo(0, y); }
    document.querySelectorAll(".co-tab[data-tab]").forEach(function (b) { b.onclick = function () { S.tab = b.getAttribute("data-tab"); re(); }; });
    document.getElementById("crCo").onchange = function () { S.co = this.value.trim(); re(); };
    document.getElementById("crYr").onchange = function () { S.yr = this.value.trim(); re(); };
    document.getElementById("crQ").onchange = function () { S.q = this.value; re(); };
    document.getElementById("crOnly").onchange = function () { S.only = this.value; re(); };
    document.getElementById("crFile").onchange = function () {
      var f = this.files[0]; if (!f) return; document.getElementById("crMsg").textContent = "읽는 중…";
      corpRead(f, function (err, rows) {
        if (err) { document.getElementById("crMsg").textContent = err; return; }
        S.hits = corpRun(rows); S.fname = f.name + " (" + rows.length.toLocaleString("ko-KR") + "줄)"; S.tab = "j"; re();
      });
    };
    document.querySelectorAll(".cr-hbtn").forEach(function (b) { b.onclick = function () { var k = b.getAttribute("data-open"); S.open[k] = !S.open[k]; re(); }; });
    document.querySelectorAll(".cr-rule [data-k]").forEach(function (el) {
      el.onchange = function () {
        var id = el.closest(".cr-rule").getAttribute("data-id"), o = corpLoad();
        o[id] = o[id] || {}; o[id][el.getAttribute("data-k")] = el.value; o[id].t = new Date().toISOString().slice(0, 10); corpSave(o);
        if (el.getAttribute("data-k") === "s") re();
      };
    });
  }


  /* ---------- 인건비 리포트 (2026-12-16) ----------
     거래처에 매달 보내는 인건비 리포트. 자료는 이 PC 브라우저에 회사별로 저장(어디에도 보내지 않음). 처음엔 예시 숫자가 들어 있다.
     다음 단계: 원천세 신고 금액과 대사 (만들 기능.md) */
  var PR_TYPES = [["w", "근로소득", "#8cc3ad"], ["d", "일용근로소득", "#c3e2d4"], ["b", "사업소득", "#f4d699"], ["e", "기타소득", "#f0b9a0"], ["i", "이자소득", "#c3cce3"], ["v", "배당소득", "#d7c6e6"], ["r", "퇴직소득", "#c9ced3"]];
  var PR_EXTRA = [["n", "근로소득자 수(명)"], ["ins", "4대보험 근로자 부담"], ["tax", "소득세+지방소득세"]];
  var prS = { co: "", edit: false };
  function prMonths(ym) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7), out = []; for (var k = 11; k >= 0; k--) { var mm = m - k, yy = y; while (mm < 1) { mm += 12; yy--; } out.push(yy + "-" + (mm < 10 ? "0" : "") + mm); } return out; }
  function prSample(ym) {
    var o = { co: "예시 주식회사", ym: ym, m: {}, people: [{ name: "예시 직원A", in: ym + "-03", out: "" }, { name: "예시 직원B", in: "2025-04-01", out: ym + "-20" }], sample: true };
    prMonths(ym).forEach(function (k, i) {
      var w = 38000000 + i * 450000 + (i % 3) * 900000;
      o.m[k] = { w: w, d: i % 4 === 0 ? 1200000 : 0, b: 3300000, e: i === 6 ? 800000 : 0, i: 0, v: i === 3 ? 10000000 : 0, r: i === 8 ? 15000000 : 0, n: 11 + Math.floor(i / 4), ins: Math.round(w * 0.094), tax: Math.round(w * 0.045) };
    });
    return o;
  }
  function prKey(co) { return "payreport:" + (co || "예시"); }
  function prList() { try { return JSON.parse(store("payreport-list") || "[]") || []; } catch (e) { return []; } }
  function prLoad(co) { try { var x = JSON.parse(store(prKey(co)) || "null"); if (x) return x; } catch (e) {} var d = new Date(), ym = prS.ym || (d.getFullYear() + "-" + (d.getMonth() < 9 ? "0" : "") + (d.getMonth() + 1)); return prSample(ym); }
  function prSave(o) { store(prKey(prS.co), JSON.stringify(o)); var l = prList(); if (prS.co && l.indexOf(prS.co) === -1) { l.push(prS.co); store("payreport-list", JSON.stringify(l)); } }
  function prTot(x) { return x ? PR_TYPES.reduce(function (a, t) { return a + (+x[t[0]] || 0); }, 0) : 0; }
  function prMil(v) { return v ? (Math.round(v / 100000) / 10).toLocaleString("ko-KR") : "0"; }
  function prWon(v) { return v ? Math.round(v).toLocaleString("ko-KR") : "-"; }
  function viewPayReport() {
    var o = prLoad(prS.co), ms = prMonths(o.ym), cur = o.m[o.ym] || {}, yr = o.ym.slice(0, 4);
    var ytd = ms.filter(function (k) { return k.slice(0, 4) === yr; });
    function sum(keys, f) { return keys.reduce(function (a, k) { return a + f(o.m[k] || {}); }, 0); }
    var curTot = prTot(cur), curIns = +cur.ins || 0, curTax = +cur.tax || 0;
    var yTot = sum(ytd, prTot), yIns = sum(ytd, function (x) { return +x.ins || 0; }), yTax = sum(ytd, function (x) { return +x.tax || 0; });
    var prev = o.m[prMonths(o.ym)[10]] || {}, diff = curTot - prTot(prev);
    var max = Math.max.apply(null, ms.map(function (k) { return prTot(o.m[k]); }).concat([1]));
    var maxN = Math.max.apply(null, ms.map(function (k) { return +(o.m[k] || {}).n || 0; }).concat([1]));
    var bars = ms.map(function (k) {
      var x = o.m[k] || {}, t = prTot(x);
      return '<div class="pr-col' + (k === o.ym ? " now" : "") + '"><span class="pr-v">' + prMil(t) + '</span><div class="pr-stack" style="height:' + Math.round(t / max * 100) + '%">' +
        PR_TYPES.filter(function (ty) { return +x[ty[0]]; }).map(function (ty) { var v = +x[ty[0]], px = v / max * 235; return '<i style="background:' + ty[2] + ";flex:" + v + '" title="' + esc(ty[1] + " " + prWon(v) + "원") + '">' + (px >= 11 ? prMil(v) : "") + "</i>"; }).join("") +
        '</div><span class="pr-m">' + (+k.slice(5)) + "월</span></div>";
    }).join("");
    var hv = ms.map(function (k) { return +(o.m[k] || {}).n || 0; }), hMin = Math.min.apply(null, hv), hMax = Math.max.apply(null, hv), hSpan = Math.max(hMax - hMin, 1);
    var hx = function (i) { return 50 + i * 100; }, hy = function (v) { return 30 + (1 - (v - hMin) / hSpan) * 60; };
    var heads = '<svg class="pr-line" viewBox="0 0 1200 130" preserveAspectRatio="none" aria-label="최근 12개월 근로소득자 수"><polyline fill="none" stroke="#6fae95" stroke-width="2.5" vector-effect="non-scaling-stroke" points="' + hv.map(function (v, i) { return hx(i) + "," + hy(v); }).join(" ") + '"/></svg>' +
      '<div class="pr-lpts">' + hv.map(function (v, i) { return '<span class="' + (ms[i] === o.ym ? "now" : "") + '" style="left:' + (hx(i) / 12) + "%;top:" + (hy(v) / 130 * 100) + '%"><b>' + v + "명</b></span>"; }).join("") + "</div>" +
      '<div class="pr-lm">' + ms.map(function (k) { return '<span class="' + (k === o.ym ? "now" : "") + '">' + (+k.slice(5)) + "월</span>"; }).join("") + "</div>";
    var used = PR_TYPES.filter(function (t) { return ms.some(function (k) { return +(o.m[k] || {})[t[0]]; }); });
    var tbl = '<table class="pr-t"><thead><tr><th>귀속월</th>' + PR_TYPES.map(function (t) { return "<th>" + t[1] + "</th>"; }).join("") + "<th>합계</th></tr></thead><tbody>" +
      ms.map(function (k) { var x = o.m[k] || {}; return "<tr" + (k === o.ym ? ' class="now"' : "") + "><td>" + k + "</td>" + PR_TYPES.map(function (t) { return "<td>" + prWon(+x[t[0]]) + "</td>"; }).join("") + "<td><b>" + prWon(prTot(x)) + "</b></td></tr>"; }).join("") +
      "<tr class=\"tot\"><td>12개월 합계</td>" + PR_TYPES.map(function (t) { return "<td>" + prWon(sum(ms, function (x) { return +x[t[0]] || 0; })) + "</td>"; }).join("") + "<td><b>" + prWon(sum(ms, prTot)) + "</b></td></tr></tbody></table>";
    var ins = o.people.filter(function (p) { return p.in && p.in.slice(0, 7) === o.ym; }), outs = o.people.filter(function (p) { return p.out && p.out.slice(0, 7) === o.ym; });
    var insY = o.people.filter(function (p) { return p.in && p.in.slice(0, 4) === yr && p.in.slice(0, 7) < o.ym; }), outsY = o.people.filter(function (p) { return p.out && p.out.slice(0, 4) === yr && p.out.slice(0, 7) < o.ym; });
    function plist(a, withOut) { return a.length ? a.map(function (p) { return "<tr><td>" + esc(p.name) + "</td><td>" + esc(p.in || "") + "</td>" + (withOut ? "<td>" + esc(p.out || "") + "</td>" : "") + "</tr>"; }).join("") : '<tr><td colspan="' + (withOut ? 3 : 2) + '" class="muted">없음</td></tr>'; }
    var kpi = function (lab, v, sub) { return '<div class="pr-k"><span>' + lab + "</span><b>" + prWon(v) + "<small>원</small></b>" + (sub ? "<em>" + sub + "</em>" : "") + "</div>"; };
    var report =
      '<div class="pr-page"><header class="pr-hd"><div><small>인건비 리포트</small><h2>' + esc(o.ym.slice(0, 4)) + "년 " + (+o.ym.slice(5)) + "월</h2></div><div class=\"pr-co\">" + esc(o.co || "") + "</div></header>" +
      '<p class="pr-note">인건비 총액은 회사가 지급한 모든 소득(근로·일용근로·사업·기타·이자·배당·퇴직)의 합계예요.</p>' +
      '<div class="pr-big"><div class="pr-hero"><span>이번 달 인건비 총액</span><b>' + prWon(curTot) + "<small>원</small></b><em>" + (diff >= 0 ? "▲ " : "▼ ") + "전월보다 " + prWon(Math.abs(diff)) + "원 " + (diff >= 0 ? "늘었어요" : "줄었어요") + "</em></div>" +
        '<div class="pr-ks">' + kpi("4대보험 징수액", curIns, "근로자 부담분") + kpi("소득세·지방소득세", curTax) + kpi("실지급액", curTot - curIns - curTax, "총액 − 보험 − 세금") + "</div></div>" +
      '<h3 class="pr-h3">' + yr + "년 누계 <small>1월 ~ " + (+o.ym.slice(5)) + "월</small></h3>" +
      '<div class="pr-ks four">' + kpi("인건비 총액", yTot) + kpi("4대보험 징수액", yIns) + kpi("소득세·지방소득세", yTax) + kpi("실지급액", yTot - yIns - yTax) + "</div>" +
      '<h3 class="pr-h3">최근 12개월 소득 종류별 지급 <small>' + ms[0] + " ~ " + ms[11] + " · 단위 백만원</small></h3>" +
      '<div class="pr-chart">' + bars + '</div><div class="pr-leg">' + used.map(function (t) { return '<span><i style="background:' + t[2] + '"></i>' + t[1] + "</span>"; }).join("") + "</div>" +
      '<h3 class="pr-h3">최근 12개월 근로소득자 수 변동 <small>명</small></h3><div class="pr-heads">' + heads + "</div>" +
      '<footer class="pr-ft">1 / 2</footer></div>' +
      '<div class="pr-page"><header class="pr-hd thin"><div><small>인건비 리포트</small><h2>' + esc(o.ym.slice(0, 4)) + "년 " + (+o.ym.slice(5)) + "월 · 상세</h2></div><div class=\"pr-co\">" + esc(o.co || "") + "</div></header>" +
      '<h3 class="pr-h3">월별 집계표 <small>소득 종류별 · 원</small></h3><div class="pr-tw">' + tbl + "</div>" +
      '<h3 class="pr-h3">' + yr + "년 입·퇴사 <small>이번 달 입사 " + ins.length + "명 · 퇴사 " + outs.length + "명 · 증감 " + (ins.length - outs.length >= 0 ? "+" : "") + (ins.length - outs.length) + "명</small></h3>" +
      '<div class="pr-io"><h4 class="pr-io-h">당월 <small>' + o.ym + '</small></h4><div><h5>입사</h5><table class="pr-t sm"><thead><tr><th>성명</th><th>입사일</th></tr></thead><tbody>' + plist(ins) + "</tbody></table></div>" +
      '<div><h5>퇴사</h5><table class="pr-t sm"><thead><tr><th>성명</th><th>입사일</th><th>퇴사일</th></tr></thead><tbody>' + plist(outs, true) + "</tbody></table></div>" +
      '<h4 class="pr-io-h">이전 기간 <small>' + (+o.ym.slice(5) > 1 ? yr + "년 1월 ~ " + (+o.ym.slice(5) - 1) + "월 · 입사 " + insY.length + "명 · 퇴사 " + outsY.length + "명" : "없음 (1월 기준)") + '</small></h4><div><h5>입사</h5><table class="pr-t sm"><thead><tr><th>성명</th><th>입사일</th></tr></thead><tbody>' + plist(insY) + "</tbody></table></div>" +
      '<div><h5>퇴사</h5><table class="pr-t sm"><thead><tr><th>성명</th><th>입사일</th><th>퇴사일</th></tr></thead><tbody>' + plist(outsY, true) + "</tbody></table></div></div>" +
      '<p class="pr-note">급여대장·일용직·사업소득·기타소득·이자·배당·퇴직소득 지급대장의 합계로 작성했어요.</p><footer class="pr-ft">2 / 2</footer></div>';
    var editor = !prS.edit ? "" :
      '<div class="card pr-ed"><h3>자료 넣기 <small class="muted">원 단위 숫자 · 엑셀에서 같은 순서로 복사해 첫 칸에 붙여 넣어도 돼요</small></h3>' +
      '<div class="co-wrap"><table class="pr-in"><thead><tr><th>귀속월</th>' + PR_TYPES.concat(PR_EXTRA).map(function (t) { return "<th>" + t[1] + "</th>"; }).join("") + "</tr></thead><tbody>" +
      ms.map(function (k) { var x = o.m[k] || {}; return "<tr><td>" + k + "</td>" + PR_TYPES.concat(PR_EXTRA).map(function (t) { return '<td><input inputmode="numeric" data-m="' + k + '" data-k="' + t[0] + '" value="' + (x[t[0]] ? x[t[0]] : "") + '"></td>'; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>" +
      '<h3>입·퇴사자</h3><div class="pr-pp">' + o.people.map(function (p, i) { return '<div><input data-p="' + i + '" data-f="name" placeholder="성명" value="' + esc(p.name) + '"><input type="date" data-p="' + i + '" data-f="in" value="' + esc(p.in || "") + '" aria-label="입사일"><input type="date" data-p="' + i + '" data-f="out" value="' + esc(p.out || "") + '" aria-label="퇴사일"><button type="button" class="btn ghost sm" data-pdel="' + i + '">지우기</button></div>'; }).join("") +
      '</div><button type="button" class="btn ghost sm" id="prAddP">+ 사람 더하기</button></div>';
    var cos = prList();
    app.innerHTML = '<h1 class="page-title">인건비 리포트</h1>' +
      '<p class="page-sub">거래처에 매달 보내는 인건비 리포트예요. 회사를 고르고 자료를 넣으면 바로 그려지고, \'PDF로 저장\'으로 2쪽 A4가 나와요. 자료는 이 PC 브라우저에만 저장돼요.' + (o.sample ? " <b>지금 보이는 숫자는 예시예요.</b>" : "") + "</p>" +
      '<div class="card co-filter pr-bar"><label>회사 <input id="prCo" list="prCos" placeholder="회사 이름" value="' + esc(prS.co) + '"><datalist id="prCos">' + cos.map(function (c) { return '<option value="' + esc(c) + '">'; }).join("") + "</datalist></label>" +
      '<label>기준월 <input type="month" id="prYm" value="' + esc(o.ym) + '"></label>' +
      '<button type="button" class="btn ghost" id="prEdit">' + (prS.edit ? "자료 넣기 닫기" : "자료 넣기") + '</button><button type="button" class="btn" id="prPdf">PDF로 저장</button>' +
      (o.sample ? "" : '<button type="button" class="btn ghost" id="prClear">이 회사 자료 비우기</button>') + "</div>" + editor + '<div class="pr-wrap" id="prReport">' + report + "</div>";
    function re() { var y = window.scrollY; viewPayReport(); window.scrollTo(0, y); }
    function touch() { if (o.sample) { o.sample = false; o.m = {}; o.people = []; o.co = prS.co; } }
    document.getElementById("prCo").onchange = function () { prS.co = this.value.trim(); re(); };
    document.getElementById("prYm").onchange = function () { if (!this.value) return; prS.ym = this.value; if (!o.sample) { o.ym = this.value; prSave(o); } re(); };
    document.getElementById("prEdit").onclick = function () { prS.edit = !prS.edit; re(); };
    document.getElementById("prPdf").onclick = function () { document.body.classList.add("pr-printing"); var t = document.title; document.title = "인건비 리포트_" + o.ym + (o.co ? "_" + o.co : ""); window.print(); setTimeout(function () { document.body.classList.remove("pr-printing"); document.title = t; }, 600); };
    var clr = document.getElementById("prClear"); if (clr) clr.onclick = function () { if (confirm("'" + (prS.co || "") + "' 자료를 모두 지울까요?")) { store(prKey(prS.co), ""); re(); } };
    document.querySelectorAll(".pr-in input").forEach(function (el) {
      el.onpaste = function (e) {
        var t = (e.clipboardData || window.clipboardData).getData("text"); if (t.indexOf("\t") === -1 && t.indexOf("\n") === -1) return;
        e.preventDefault(); touch(); var keys = PR_TYPES.concat(PR_EXTRA).map(function (x) { return x[0]; }), r0 = ms.indexOf(el.dataset.m), c0 = keys.indexOf(el.dataset.k);
        t.replace(/\r/g, "").split("\n").filter(function (l) { return l.trim(); }).forEach(function (line, ri) {
          var k = ms[r0 + ri]; if (!k) return; o.m[k] = o.m[k] || {};
          line.split("\t").forEach(function (v, ci) { var kk = keys[c0 + ci]; if (kk) o.m[k][kk] = +String(v).replace(/[^0-9.\-]/g, "") || 0; });
        });
        prSave(o); re();
      };
      el.onchange = function () { touch(); o.m[el.dataset.m] = o.m[el.dataset.m] || {}; o.m[el.dataset.m][el.dataset.k] = +el.value.replace(/[^0-9.\-]/g, "") || 0; prSave(o); re(); };
    });
    document.querySelectorAll(".pr-pp [data-p]").forEach(function (el) { el.onchange = function () { touch(); var p = o.people[+el.dataset.p]; if (p) { p[el.dataset.f] = el.value; prSave(o); re(); } }; });
    document.querySelectorAll("[data-pdel]").forEach(function (b) { b.onclick = function () { touch(); o.people.splice(+b.dataset.pdel, 1); prSave(o); re(); }; });
    var ap = document.getElementById("prAddP"); if (ap) ap.onclick = function () { touch(); o.people.push({ name: "", in: o.ym + "-01", out: "" }); prSave(o); re(); };
  }


  /* ---------- 연말정산 체크리스트 (2026-12-21) ----------
     '숫자곳간 작업\4. 연말정산\2026년 귀속 연말정산 근로자 질문지.html' 을 수집자료_새로고침 때 yearend/questionnaire-2026.html 로 복사해 보여 줌.
     근로자가 답한 내용은 그 근로자 브라우저에만 저장되고 'PDF로 저장'으로 제출. */
  function viewYearend() {
    var y = "2026", url = "yearend/questionnaire-" + y + ".html";
    app.innerHTML = '<h1 class="page-title">연말정산 체크리스트</h1>' +
      '<p class="page-sub">' + y + '년 귀속 근로자 질문지예요. 항목마다 \'신청함 / 신청 안 함\'과 요건 질문에 답하면 공제 가능 여부가 바로 보이고, 맨 아래 \'PDF로 저장\'으로 제출용 파일이 나와요. 답은 입력한 브라우저에만 저장되고 어디에도 보내지 않아요.</p>' +
      '<div class="card co-filter"><a class="btn" href="' + url + '" target="_blank" rel="noopener">새 창으로 열기</a>' +
      '<button type="button" class="btn ghost" id="ysCopy">링크 복사 (직원에게 보내기)</button><span class="muted" id="ysMsg" role="status"></span></div>' +
      '<iframe class="ys-frame" src="' + url + '" title="' + y + '년 귀속 연말정산 근로자 질문지"></iframe>';
    document.getElementById("ysCopy").onclick = function () {
      var full = new URL(url, location.href).href, m = document.getElementById("ysMsg");
      if (/^file:/.test(full)) { m.textContent = "PC 곳간 주소는 직원이 열 수 없어요. 인터넷판 곳간에서 복사하거나, 파일을 메일로 보내 주세요."; return; }
      (navigator.clipboard ? navigator.clipboard.writeText(full) : Promise.reject()).then(function () { m.textContent = "복사했어요."; }, function () { m.textContent = full; });
    };
  }

  /* 연말정산 계산기 (2026-12-24): 숫자곳간 작업\4. 연말정산\2026년 귀속 연말정산 계산기.html → yearend/calculator-2026.html. 블로그 공유용 공개 주소가 있음 */
  function viewTaxCalc() {
    var y = "2026", url = "yearend/calculator-" + y + ".html", pub = "https://yde1201.github.io/YDE-NOTES/" + url;
    app.innerHTML = '<h1 class="page-title">연말정산 계산기</h1>' +
      '<p class="page-sub">' + y + '년 귀속 연말정산을 대략 계산하고, 맞벌이 부부는 부양가족을 누구에게 넣는 게 유리한지 비교해요. 블로그 댓글에는 아래 \'공개 링크 복사\'로 나오는 주소를 붙이면 돼요(곳간 비밀번호 없이 이 계산기만 열려요).</p>' +
      '<div class="card co-filter"><a class="btn" href="' + url + '" target="_blank" rel="noopener">새 창으로 열기</a>' +
      '<button type="button" class="btn ghost" id="tcCopy">공개 링크 복사 (블로그용)</button><span class="muted" id="tcMsg" role="status"></span></div>' +
      '<iframe class="ys-frame" src="' + url + '" title="' + y + '년 귀속 연말정산 계산기"></iframe>';
    document.getElementById("tcCopy").onclick = function () {
      var m = document.getElementById("tcMsg");
      (navigator.clipboard ? navigator.clipboard.writeText(pub) : Promise.reject()).then(function () { m.textContent = "복사했어요: " + pub; }, function () { m.textContent = pub; });
    };
  }

  /* ---------- 길 찾기(라우터) ---------- */
  function route() {
    var h = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
    var path = h.split("?")[0], query = h.indexOf("?") !== -1 ? h.slice(h.indexOf("?") + 1) : "";
    var parts = path.split("/").filter(Boolean);
    var nav = parts[0] || "home";
    document.body.classList.remove("nav-open");
    document.title = "숫자곳간";
    if (nav === "lectures") viewLectures();
    else if (nav === "lecture") { nav = "lectures"; viewLecture(parts[1], parts[2]); }
    else if (nav === "search") viewSearch((query.match(/(?:^|&)q=([^&]*)/) || [])[1] || "");
    else if (nav === "clients") viewClients(parts[1]);
    else if (nav === "dict") { if (parts[1]) viewDictEntry(parts[1], parts[2]); else viewDict(); }
    else if (nav === "calculator") viewCalculator();
    else if (nav === "payroll") viewPayroll();
    else if (nav === "collect") viewCollect();
    else if (nav === "corp") viewCorp();
    else if (nav === "yearend") viewYearend();
    else if (nav === "taxcalc") viewTaxCalc();
    else if (nav === "payreport") viewPayReport();
    else if (nav === "tools") viewTools();
    else if (nav === "cts1") viewCts1();
    else if (nav === "ask") viewAsk();
    else { nav = "home"; viewHome(); }
    document.querySelectorAll(".sidenav a").forEach(function (a) { a.classList.toggle("active", a.dataset.nav === nav); });
    document.querySelectorAll(".nav-sec").forEach(function (sec) { sec.querySelector(".nav-group").classList.toggle("on", !!sec.querySelector('a[data-nav="' + nav + '"]')); });
    if (parts[0] !== "lecture") window.scrollTo(0, 0);
  }

  /* ---------- 테마, 메뉴 ---------- */
  var saved = store("theme");
  if (saved === "dark" || saved === "light") document.documentElement.setAttribute("data-theme", saved);
  document.getElementById("themeBtn").onclick = function () {
    var cur = document.documentElement.getAttribute("data-theme") ||
      (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    var next = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    document.querySelectorAll(".lec-host").forEach(function (h) { h.setAttribute("data-theme", next); });
    store("theme", next);
  };
  /* 긴 목록에서 맨 위로 */
  var topBtn = document.createElement("button");
  topBtn.className = "to-top"; topBtn.type = "button"; topBtn.setAttribute("aria-label", "맨 위로"); topBtn.textContent = "↑";
  topBtn.onclick = function () { window.scrollTo({ top: 0, behavior: "smooth" }); };
  document.body.appendChild(topBtn);
  window.addEventListener("scroll", function () { topBtn.classList.toggle("show", window.scrollY > 700); }, { passive: true });
  /* 메뉴 순서: 묶음·항목을 ▲▼로 옮기고 이 기기 브라우저에 저장 */
  var NAV_KEY = "nav-order", navEl = document.getElementById("sidenav"), NAV_DEFAULT = navEl.innerHTML;
  function navSave() {
    var o = { secs: [], items: {} };
    navEl.querySelectorAll(".nav-sec").forEach(function (sec) {
      o.secs.push(sec.dataset.sec);
      o.items[sec.dataset.sec] = [].map.call(sec.querySelectorAll(".nav-items > a"), function (a) { return a.dataset.key; });
    });
    store(NAV_KEY, JSON.stringify(o));
  }
  function navMarks() {
    navEl.querySelectorAll(".nav-mv").forEach(function (m) {
      var el = m.parentNode.classList.contains("nav-group") ? m.parentNode.parentNode : m.parentNode;
      var sib = function (d) { var e = el; do { e = d < 0 ? e.previousElementSibling : e.nextElementSibling; } while (e && e.tagName !== el.tagName); return e; };
      m.children[0].disabled = !sib(-1) || !sib(-1).matches(".nav-sec, a.sub");
      m.children[1].disabled = !sib(1) || !sib(1).matches(".nav-sec, a.sub");
    });
  }
  function navApply() {
    var o; try { o = JSON.parse(store(NAV_KEY) || "null"); } catch (e) { o = null; }
    if (!o) return;
    var foot = document.getElementById("navOrderBtn");
    (o.secs || []).forEach(function (k) { var sec = navEl.querySelector('.nav-sec[data-sec="' + k + '"]'); if (sec) navEl.insertBefore(sec, foot); });
    var work = navEl.querySelector('.nav-sec[data-sec="work"]');
    navEl.querySelectorAll(".nav-sec").forEach(function (sec) { if ((o.secs || []).indexOf(sec.dataset.sec) === -1 && work) navEl.insertBefore(sec, work); });
    Object.keys(o.items || {}).forEach(function (k) {
      var box = navEl.querySelector('.nav-sec[data-sec="' + k + '"] .nav-items');
      if (!box) return;
      var rest = [].filter.call(box.querySelectorAll(":scope > a"), function (a) { return o.items[k].indexOf(a.dataset.key) === -1; });
      o.items[k].forEach(function (key) { var a = box.querySelector(':scope > a[data-key="' + key + '"]'); if (a) box.appendChild(a); });
      rest.forEach(function (a) { if (a.dataset.key === "tools") box.insertBefore(a, box.firstChild); else box.appendChild(a); });  /* 새로 생긴 메뉴는 끝에 (도구함만 맨 위) */
    });
  }
  function navSetup() {
    navEl.querySelectorAll(".nav-group, .nav-items > a").forEach(function (el) {
      var m = document.createElement("span"); m.className = "nav-mv";
      m.innerHTML = '<button type="button" aria-label="위로">▲</button><button type="button" aria-label="아래로">▼</button>';
      m.onclick = function (e) {
        e.preventDefault(); e.stopPropagation();
        var b = e.target.closest("button"); if (!b || b.disabled) return;
        var it = el.classList.contains("nav-group") ? el.parentNode : el, up = b === m.children[0];
        var t = up ? it.previousElementSibling : it.nextElementSibling;
        while (t && !t.matches(".nav-sec, a.sub")) t = up ? t.previousElementSibling : t.nextElementSibling;
        if (!t) return;
        it.parentNode.insertBefore(it, up ? t : t.nextElementSibling);
        navSave(); navMarks();
      };
      el.appendChild(m);
    });
    var rs = document.createElement("button"); rs.type = "button"; rs.className = "nav-reset"; rs.textContent = "처음 순서로 되돌리기";
    rs.onclick = function () { store(NAV_KEY, ""); navEl.innerHTML = NAV_DEFAULT; navSetup(); document.body.classList.add("nav-edit"); document.getElementById("navOrderBtn").textContent = "✓ 순서 바꾸기 끝내기"; navMarks(); route(); footText(); };
    navEl.insertBefore(rs, document.getElementById("navFoot"));
    document.getElementById("navOrderBtn").onclick = function () {
      var on = document.body.classList.toggle("nav-edit");
      this.textContent = on ? "✓ 순서 바꾸기 끝내기" : "⇅ 메뉴 순서 바꾸기";
      navMarks();
    };
    navMarks();
  }
  navEl.addEventListener("click", function (e) { if (document.body.classList.contains("nav-edit") && e.target.closest(".nav-items a") && !e.target.closest(".nav-mv")) e.preventDefault(); }, true);
  navApply(); navSetup();
  document.getElementById("menuBtn").onclick = function () { document.body.classList.toggle("nav-open"); };
  document.getElementById("scrim").onclick = function () { document.body.classList.remove("nav-open"); };
  function footText() { document.getElementById("navFoot").textContent = USING_SAMPLE ? "예시 데이터로 보는 중" :
    "요약본 " + LECTURES.filter(function (l) { return !l.stub; }).length + "개" + (META.built ? " · " + META.built + " 업데이트" : "") + (META.public ? " · 공개용" : ""); }
  footText();

  if (!document.getElementById("stackCss")) {
    var st = document.createElement("style"); st.id = "stackCss"; st.textContent = STACK_CSS; document.head.appendChild(st);
  }
  window.addEventListener("hashchange", route);
  route();
}

/* ---------- 비밀번호 잠금 (인터넷에 올린 버전) ----------
   data/encrypted.js 가 있으면 비밀번호를 받아 요약본을 풀어요 (AES-GCM, PBKDF2-SHA256). */
function b64(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
function unlock(password) {
  var E = window.ENCRYPTED_SUMMARIES, enc = new TextEncoder();
  return crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]).then(function (base) {
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(E.salt), iterations: E.iter, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  }).then(function (key) {
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(E.iv) }, key, b64(E.data));
  }).then(function (buf) { return JSON.parse(new TextDecoder().decode(buf)); });
}
function lockScreen() {
  var app = document.getElementById("app");
  document.getElementById("sidenav").style.visibility = "hidden";
  app.innerHTML = '<div class="card" style="max-width:420px;margin:40px auto">' +
    '<h1 class="page-title" style="font-size:22px">🔒 숫자곳간</h1>' +
    '<p class="muted" style="margin:0 0 16px">비밀번호를 넣으면 열려요.</p>' +
    '<form id="lockForm" class="searchbox"><input id="pw" type="password" autocomplete="current-password" placeholder="비밀번호" aria-label="비밀번호"><button class="btn">열기</button></form>' +
    '<label class="muted" style="display:flex;gap:6px;align-items:center;margin-top:12px;font-size:14px"><input type="checkbox" id="remember" checked> 이 기기에서 기억하기</label>' +
    '<p id="lockMsg" style="color:var(--warn-line);min-height:1.5em;margin:10px 0 0"></p></div>';
  document.getElementById("lockForm").onsubmit = function (e) {
    e.preventDefault();
    var pw = document.getElementById("pw").value, msg = document.getElementById("lockMsg");
    msg.textContent = "여는 중…";
    unlock(pw).then(function (data) {
      try { if (document.getElementById("remember").checked) localStorage.setItem("notes-pw", pw); } catch (err) {}
      openWith(data);
    }).catch(function () { msg.textContent = "비밀번호가 맞지 않아요. 다시 넣어 주세요."; });
  };
}
function openWith(data) {
  window.SUMMARIES = data;
  document.getElementById("sidenav").style.visibility = "";
  main();
}
(function boot() {
  if (window.SUMMARIES || !window.ENCRYPTED_SUMMARIES) { main(); return; }
  if (!(window.crypto && crypto.subtle)) {
    document.getElementById("app").innerHTML = "<p>이 브라우저에서는 열 수 없어요. 크롬이나 사파리 최신 버전으로 열어 주세요.</p>";
    return;
  }
  var saved = null;
  try { saved = localStorage.getItem("notes-pw"); } catch (e) {}
  if (saved) unlock(saved).then(openWith).catch(lockScreen); else lockScreen();
})();
