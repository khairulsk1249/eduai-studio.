// Whiteboard quiz engine. Reads /board.json, lays every page out once, then window.renderFrame(t) shows time t.
// renderFrame returns a state key: two frames with the same key look identical (the renderer reuses the image).
// Features: themes (white, green, black, notebook), handwriting reveal, ==highlight== and **red** marks, answer circle +
// tick, think timer, progress dots, diagrams in notes (formula, table, timeline, flow), duster wipe, thumbnail mode.
(() => {
  const BW = 1876, BH = 1036;
  const $ = (id) => document.getElementById(id);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const smooth = (k) => k * k * (3 - 2 * k);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const THEMES = {
    white: { bg: "#fcfcfa", ink: "#1b2a4a", red: "#c0262d", blue: "#1d4ed8", notes: "#14532d", grey: "#9aa3ad",
      answer: "#16a34a", hl: "rgba(255,220,0,0.55)", frame: "linear-gradient(180deg,#d9dde2,#aab1b9 50%,#c9ced4)",
      eraser: "linear-gradient(180deg,#3d4b5c 0 64%,#e8e3d8 64% 100%)", chalk: false, smudge: "rgba(140,145,150,0.022)", dim: 0.55 },
    green: { bg: "#24402f", ink: "#f3f3ec", red: "#ff9b8f", blue: "#a9d2ff", notes: "#d4f5c9", grey: "rgba(255,255,255,0.38)",
      answer: "#ffe066", hl: "rgba(255,226,102,0.30)", frame: "linear-gradient(180deg,#8a5a33,#5e3a1f 50%,#7a4e2b)",
      eraser: "linear-gradient(180deg,#7b5230 0 60%,#d8d2c4 60% 100%)", chalk: true, smudge: "rgba(255,255,255,0.035)", dim: 0.6 },
    black: { bg: "#1f2326", ink: "#f2f2ee", red: "#ff8f8f", blue: "#9cc9ff", notes: "#cdeec2", grey: "rgba(255,255,255,0.35)",
      answer: "#ffe066", hl: "rgba(255,226,102,0.30)", frame: "linear-gradient(180deg,#8a5a33,#5e3a1f 50%,#7a4e2b)",
      eraser: "linear-gradient(180deg,#7b5230 0 60%,#d8d2c4 60% 100%)", chalk: true, smudge: "rgba(255,255,255,0.04)", dim: 0.6 },
    notebook: { bg: "#fffdf3", ink: "#1f2a5a", red: "#c62828", blue: "#1565c0", notes: "#2e6b30", grey: "#a7b4c8",
      answer: "#2e7d32", hl: "rgba(255,226,0,0.5)", frame: "linear-gradient(180deg,#e9e4d6,#d8d1bf)",
      eraser: "linear-gradient(180deg,#e05a74 0 100%)", chalk: false, smudge: "rgba(160,150,120,0.02)", dim: 0.55, ruled: true },
  };
  let T = THEMES.white;
  let B = null, ST = {}, PAGES = [], FIT = [], QTOTAL = 0;
  const SVGNS = "http://www.w3.org/2000/svg";

  // ---------- tokens with ==highlight== and **red** marks
  function tokensOf(text, cls) {
    const out = [];
    let hl = false, em = false;
    for (let w of String(text).trim().split(/\s+/).filter(Boolean)) {
      let startHl = false, endHl = false, startEm = false, endEm = false;
      while (true) {
        if (w.startsWith("==")) { startHl = true; w = w.slice(2); continue; }
        if (w.startsWith("**")) { startEm = true; w = w.slice(2); continue; }
        break;
      }
      while (true) {
        if (w.endsWith("==") && w.length > 2) { endHl = true; w = w.slice(0, -2); continue; }
        if (w.endsWith("**") && w.length > 2) { endEm = true; w = w.slice(0, -2); continue; }
        const m = w.match(/^(.*?)(==|\*\*)([।,.?!:;)\]]*)$/);
        if (m && m[1]) { if (m[2] === "==") endHl = true; else endEm = true; w = m[1] + m[3]; continue; }
        break;
      }
      if (startHl) hl = true;
      if (startEm) em = true;
      const c = [cls, hl ? "hl" : "", em ? "em" : ""].filter(Boolean).join(" ");
      if (w) out.push({ w, cls: c });
      if (endHl) hl = false;
      if (endEm) em = false;
    }
    return out;
  }
  const plain = (s) => String(s || "").replace(/==|\*\*/g, "");

  // ---------- text layout: tokens -> lines (measured with the real font)
  function layout(tokens, width, size, align) {
    const m = document.createElement("div");
    m.className = "measure"; m.style.width = width + "px"; m.style.fontSize = size + "px";
    m.style.textAlign = align || "left";
    m.innerHTML = tokens.map((t, i) => `<span data-i="${i}" class="${t.cls || ""}">${esc(t.w)}</span>`).join(" ");
    document.body.appendChild(m);
    const spans = [...m.querySelectorAll("span")];
    const rows = [];
    for (const s of spans) {
      const top = s.offsetTop;
      let r = rows.find((x) => Math.abs(x.top - top) < size * 0.5);
      if (!r) { r = { top, spans: [] }; rows.push(r); }
      r.spans.push(s);
    }
    const lh = size * 1.32;
    const lines = rows.map((r, k) => {
      const first = r.spans[0], last = r.spans[r.spans.length - 1];
      const x = first.offsetLeft, w = last.offsetLeft + last.offsetWidth - x;
      const html = r.spans.map((s) => `<span class="${s.className}">${s.innerHTML}</span>`).join(" ");
      const hls = r.spans.filter((s) => s.classList.contains("hl")).map((s) => ({ a: (s.offsetLeft - x) / Math.max(1, w), b: (s.offsetLeft + s.offsetWidth - x) / Math.max(1, w) }));
      return { x, y: k * lh, w, h: lh, html, hls };
    });
    const maxW = Math.max(0, ...lines.map((l) => l.w));
    m.remove();
    return { lines, height: lines.length * lh, maxW, size };
  }
  function fit(tokens, width, maxH, big, small, align) {
    for (let s = big; s >= small; s -= 2) { const L = layout(tokens, width, s, align); if (L.height <= maxH) return { ...L, over: false }; }
    return { ...layout(tokens, width, small, align), over: true };
  }

  // ---------- items
  function makeItem(page, L, x, y, color, spec, extra = {}) {
    const box = document.createElement("div");
    box.className = "item"; box.style.left = x + "px"; box.style.top = y + "px"; box.style.fontSize = L.size + "px";
    box.style.color = color;
    if (T.chalk) box.style.textShadow = "0 0 1.5px rgba(255,255,255,0.35)";
    const lines = L.lines.map((l) => {
      const d = document.createElement("div");
      d.className = "line"; d.style.left = l.x + "px"; d.style.top = l.y + "px"; d.style.width = (l.w + 12) + "px";
      d.innerHTML = l.html; d.style.visibility = "hidden";
      for (const s of d.querySelectorAll(".em")) s.style.color = T.red;
      for (const s of d.querySelectorAll(".lbl")) s.style.color = T.blue;
      // merge neighbouring highlighted words into one marker stroke behind the text
      const ranges = [];
      for (const h of l.hls) { const last = ranges[ranges.length - 1];
        if (last && h.a - last.b < 0.04) last.b = h.b; else ranges.push({ a: h.a, b: h.b }); }
      const hlEls = ranges.map((r) => { const bar = document.createElement("div");
        bar.style.cssText = `position:absolute;left:${(r.a * l.w - 6).toFixed(1)}px;top:${(l.h * 0.2).toFixed(1)}px;height:${(l.h * 0.66).toFixed(1)}px;` +
          `width:0px;background:${T.hl};border-radius:8px;z-index:-1`;
        d.appendChild(bar); return { el: bar, a: r.a, b: r.b, w: (r.b - r.a) * l.w + 12 }; });
      box.appendChild(d);
      return { ...l, el: d, hlEls };
    });
    page.el.appendChild(box);
    const text = L.lines.map((l) => l.html.replace(/<[^>]+>/g, "")).join(" ");
    const it = { el: box, x, y, lines, color, at: spec?.at, end: spec?.end, len: text.length, size: L.size,
      height: L.height, maxW: L.maxW, ...extra };
    page.items.push(it);
    return it;
  }

  function wobblyLine(x0, y0, x1, y1, seed, amp = 2.5) {
    const r = rng(seed), n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 40));
    let d = `M ${x0.toFixed(1)} ${y0.toFixed(1)}`;
    for (let k = 1; k <= n; k++) {
      const f = k / n, j = k === n ? 0 : (r() - 0.5) * amp;
      d += ` L ${(x0 + (x1 - x0) * f + (y1 !== y0 ? j : 0)).toFixed(1)} ${(y0 + (y1 - y0) * f + (y1 === y0 ? j : 0)).toFixed(1)}`;
    }
    return d;
  }
  function boxPath(x, y, w, h, seed) {
    const r = rng(seed), o = () => (r() - 0.5) * 5;
    return `M ${x + o()} ${y + o()} L ${x + w + o()} ${y + o()} L ${x + w + o()} ${y + h + o()} L ${x + o()} ${y + h + o()} Z`;
  }
  function arrowPath(x0, y, x1) {
    return `M ${x0} ${y} L ${x1} ${y} M ${x1 - 18} ${y - 12} L ${x1} ${y} L ${x1 - 18} ${y + 12}`;
  }
  function ellipsePath(x, y, w, h, seed) {
    const r = rng(seed), cx = x + w / 2, cy = y + h / 2, rx = w / 2 + 16, ry = h / 2 + 14, ph = r() * 6;
    const a0 = -2.4 + r() * 0.3;
    let d = "";
    for (let k = 0; k <= 100; k++) {
      const a = a0 + (Math.PI * 2 * 1.1) * k / 100;
      const wob = 1 + 0.025 * Math.sin(3 * a + ph) + 0.03 * (k / 100);
      d += `${k ? "L" : "M"} ${(cx + Math.cos(a) * rx * wob).toFixed(1)} ${(cy + Math.sin(a) * ry * wob).toFixed(1)} `;
    }
    return d;
  }

  const qWord = () => ST.q_word || "प्रश्न";
  const xWord = () => ST.explain_word || "व्याख्या";

  function header(page, label, number) {
    const L = layout(tokensOf(label), 900, 52);
    makeItem(page, L, 60, 22, T.red, { at: page.start + 0.05, end: page.start + 0.55 }, { quick: true });
    const tag = [ST.exam, ST.subject].filter(Boolean).join(" · ");
    if (tag) {
      const TL = layout(tokensOf(tag), 900, 38);
      makeItem(page, TL, BW - 60 - TL.maxW, 34, T.blue, { at: page.start + 0.1, end: page.start + 0.6 }, { quick: true });
    }
    page.paths.push({ d: wobblyLine(50, 112, BW - 50, 112, page.idx * 31 + 7, 3), color: T.grey, width: 4,
      t0: page.start + 0.1, t1: page.start + 0.55 });
    if (ST.progress !== false && QTOTAL > 1 && number) progressDots(page, number);
  }

  function progressDots(page, number) {
    const n = QTOTAL, y = BH - 30;
    if (n > 40) { // a bar instead of dots
      const x0 = BW / 2 - 400, x1 = BW / 2 + 400, xf = x0 + (x1 - x0) * number / n;
      page.static.push(`<path d="M ${x0} ${y} L ${x1} ${y}" stroke="${T.grey}" stroke-width="10" stroke-linecap="round" fill="none"/>`,
        `<path d="M ${x0} ${y} L ${xf} ${y}" stroke="${T.red}" stroke-width="10" stroke-linecap="round" fill="none"/>`);
      return;
    }
    const gap = Math.min(40, 900 / n), x0 = BW / 2 - gap * (n - 1) / 2;
    for (let k = 1; k <= n; k++) {
      const x = x0 + gap * (k - 1);
      if (k < number) page.static.push(`<circle cx="${x}" cy="${y}" r="8" fill="${T.answer}" opacity="0.85"/>`);
      else if (k === number) page.static.push(`<circle cx="${x}" cy="${y}" r="12" fill="${T.red}"/><circle cx="${x}" cy="${y}" r="17" fill="none" stroke="${T.red}" stroke-width="3"/>`);
      else page.static.push(`<circle cx="${x}" cy="${y}" r="8" fill="none" stroke="${T.grey}" stroke-width="3"/>`);
    }
  }
  const contentBottom = () => (ST.progress !== false && QTOTAL > 1 ? BH - 62 : BH - 36);

  function buildPage(spec, idx) {
    const el = document.createElement("div");
    el.className = "page"; el.style.display = "none";
    $("pages").appendChild(el);
    const page = { spec, idx, el, start: spec.start, end: spec.end, items: [], paths: [], options: [], answer: null,
      static: [], think: null };
    const type = spec.type || "question";

    if (type === "title" || type === "outro") {
      buildTitle(page, spec.lines || [], spec.thumb ? { xl: 150, lg: 112, md: 84, sm: 62 } : { xl: 104, lg: 78, md: 58, sm: 42 });
      return page;
    }
    if (type === "notes") {
      header(page, spec.heading || (spec.number ? `${qWord()} ${spec.number} — ${xWord()}` : xWord()), spec.number);
      layoutNotes(page, spec.notes || [], 140, contentBottom(), 58, 30);
      return page;
    }

    // question page
    const label = spec.number ? `${qWord()} ${spec.number}${spec.total || QTOTAL ? " / " + (spec.total || QTOTAL) : ""}` : qWord();
    header(page, label, spec.number);
    const qL = fit(tokensOf(spec.question?.text || ""), 1700, 330, 70, 40);
    if (qL.over) FIT.push({ page: idx, type, problem: "question text does not fit" });
    makeItem(page, qL, 90, 135, T.ink, spec.question);
    let y = 135 + qL.height + 26;

    const opts = spec.options || [];
    const optToks = (o) => [{ w: `(${o.label})`, cls: "lbl" }, ...tokensOf(o.text)];
    let size = 60, grid = false, Ls = [];
    const nn = (spec.notes || []).length;
    const notesMin = nn ? 70 + 50 * Math.min(3, nn) : 0;
    const room = contentBottom() - y - notesMin;
    for (size = 60; size >= 32; size -= 2) {
      Ls = opts.map((o) => layout(optToks(o), 760, size));
      if (opts.length > 1 && Ls.every((L) => L.lines.length === 1)) {
        const rows = Math.ceil(opts.length / 2);
        if (rows * (size * 1.32 + 22) <= room) { grid = true; break; }
      }
      Ls = opts.map((o) => layout(optToks(o), 1600, size));
      if (Ls.reduce((s, L) => s + L.height + 18, 0) <= room) break;
    }
    if (size < 32) { size = 32; FIT.push({ page: idx, type, problem: "options do not fit" }); }
    const optItems = opts.map((o, k) => {
      const L = Ls[k];
      let ox = 170, oy = y;
      if (grid) { ox = k % 2 === 0 ? 170 : 170 + 830; oy = y + Math.floor(k / 2) * (size * 1.32 + 22); }
      else { oy = y + Ls.slice(0, k).reduce((s, L2) => s + L2.height + 18, 0); }
      const it = makeItem(page, L, ox, oy, T.ink, o, { label: String(o.label).trim() });
      page.options.push(it);
      return it;
    });
    y = grid ? y + Math.ceil(opts.length / 2) * (size * 1.32 + 22) : y + Ls.reduce((s, L) => s + L.height + 18, 0);

    if (spec.answer) {
      const it = optItems.find((o) => o.label.toUpperCase() === String(spec.answer.label).trim().toUpperCase());
      if (it) {
        page.answer = { it, at: spec.answer.at, d: ellipsePath(it.x - 10, it.y, it.maxW + 20, it.height, idx * 101 + 3),
          tick: `M ${it.x - 120} ${it.y + it.height * 0.55} L ${it.x - 95} ${it.y + it.height * 0.85} L ${it.x - 45} ${it.y + it.height * 0.05}` };
      } else FIT.push({ page: idx, type, problem: `answer label ${spec.answer.label} not among options` });
    }
    if (spec.think && spec.think.at != null) {
      const stop = Math.min(spec.think.at + (spec.think.secs || 5), spec.answer?.at ?? 1e9, page.end - 0.5);
      if (stop - spec.think.at >= 1) page.think = { at: spec.think.at, stop, secs: stop - spec.think.at };
    }
    if (nn) layoutNotes(page, spec.notes, y + 16, contentBottom(), 50, 28);
    return page;
  }

  function buildTitle(page, lines, sizes) {
    const colors = [T.red, T.ink, T.blue, T.notes];
    const blocks = lines.map((ln, k) => {
      const size = sizes[ln.size || (k === 0 ? "xl" : "md")] || sizes.md;
      return { ln, L: fit(tokensOf(ln.text), 1640, 420, size, Math.round(size * 0.6), "center"), color: ln.color || colors[k % colors.length] };
    });
    const total = blocks.reduce((s, b) => s + b.L.height, 0) + 30 * Math.max(0, blocks.length - 1);
    let y = Math.max(40, (BH - total) / 2);
    blocks.forEach((b, k) => {
      const it = makeItem(page, b.L, (BW - 1640) / 2, y, b.color, b.ln);
      if (k === 0) {
        const yy = y + b.L.height + 4, x0 = (BW - b.L.maxW) / 2, x1 = x0 + b.L.maxW;
        page.paths.push({ d: `M ${x0} ${yy} Q ${(x0 + x1) / 2} ${yy + 10} ${x1} ${yy - 4}`, color: T.red, width: 6, after: it });
      }
      y += b.L.height + 30;
    });
    if (blocks.some((b) => b.L.over) || y > BH) FIT.push({ page: page.idx, type: page.spec.type, problem: "title text too long" });
  }

  // ---------- notes: text points and diagrams
  function splitTimes(at, end, n, firstShare = 0) {
    const span = Math.max(0.6 * n, (end ?? at + 1.2 * n) - at);
    const first = span * firstShare, rest = (span - first) / Math.max(1, n);
    return { first: [at, at + first], step: (k) => [at + first + rest * k, at + first + rest * (k + 1) - 0.05] };
  }
  function measureNote(n, s) {
    const kind = n.kind || "text";
    if (kind === "text") { const L = layout(tokensOf("• " + n.text), 1700, s); return { h: L.height, L }; }
    if (kind === "formula") { const L = layout(tokensOf(n.text), 1500, Math.round(s * 1.1), "center"); return { h: L.height + 48, L }; }
    const cs = Math.round(s * 0.9), lh = cs * 1.32;
    if (kind === "table") {
      const rows = n.rows || [], C = Math.max(0, ...rows.map((r) => r.length));
      const cellL = rows.map((r) => r.map((c) => layout(tokensOf(String(c)), 1600 / Math.max(1, C) - 36, cs)));
      const rowH = cellL.map((r) => Math.max(lh, ...r.map((L) => L.height)) + 16);
      return { h: rowH.reduce((a, b) => a + b, 0), cellL, rowH, C };
    }
    if (kind === "timeline") {
      const pts = n.points || [], gap = 1600 / Math.max(1, pts.length);
      const tL = pts.map((p) => layout(tokensOf(String(p.text || "")), gap - 24, cs, "center"));
      return { h: lh + 40 + Math.max(lh, ...tL.map((L) => L.height)) + 10, tL, gap, lh };
    }
    if (kind === "flow") {
      const st = n.steps || [], bw = (1640 - 70 * Math.max(0, st.length - 1)) / Math.max(1, st.length);
      const sL = st.map((x) => layout(tokensOf(String(x)), bw - 30, cs, "center"));
      return { h: Math.max(lh, ...sL.map((L) => L.height)) + 34, sL, bw };
    }
    return { h: 0 };
  }

  function layoutNotes(page, notes, top, bottom, big, small) {
    const room = bottom - top;
    let s = big, M;
    for (; s >= small; s -= 2) {
      M = notes.map((n) => measureNote(n, s));
      if (M.reduce((a, m) => a + m.h + 12, 0) <= room) break;
    }
    if (s < small) { s = small; M = notes.map((n) => measureNote(n, s));
      FIT.push({ page: page.idx, type: page.spec.type || "question", problem: "notes do not fit — split into a notes page" }); }
    let y = top;
    notes.forEach((n, k) => { placeNote(page, n, M[k], 90, y, k); y += M[k].h + 12; });
  }

  function placeNote(page, n, m, x, y, k) {
    const kind = n.kind || "text", seed = page.idx * 997 + k * 13;
    const col = n.color || T.notes;
    if (kind === "text") { makeItem(page, m.L, x, y, col, n); return; }
    if (kind === "formula") {
      const w = m.L.maxW + 70, bx = (BW - w) / 2;
      const it = makeItem(page, m.L, (BW - 1500) / 2, y + 24, T.ink, n);
      page.paths.push({ d: boxPath(bx, y + 6, w, m.L.height + 36, seed), color: T.red, width: 5, after: it });
      return;
    }
    if (kind === "table") {
      const rows = n.rows || [], C = m.C;
      const colW = [...Array(C)].map((_, c) => Math.min(1600 / C, Math.max(...m.cellL.map((r) => (r[c]?.maxW || 0))) + 44));
      const W = colW.reduce((a, b) => a + b, 0), x0 = (BW - W) / 2, H = m.h;
      const cells = rows.length * C;
      const tm = splitTimes(n.at, n.end, cells, 0.15);
      // grid lines
      let d = boxPath(x0, y, W, H, seed);
      let yy = y;
      m.rowH.slice(0, -1).forEach((h) => { yy += h; d += " " + wobblyLine(x0, yy, x0 + W, yy, seed + yy, 2); });
      let xx = x0;
      colW.slice(0, -1).forEach((w) => { xx += w; d += " " + wobblyLine(xx, y, xx, y + H, seed + xx, 2); });
      page.paths.push({ d, color: T.grey, width: 3.5, t0: tm.first[0], t1: tm.first[1] });
      let cy = y, idx = 0;
      rows.forEach((r, ri) => {
        let cx = x0;
        r.forEach((c, ci) => {
          const L = m.cellL[ri][ci], [a, b] = tm.step(idx++);
          makeItem(page, L, cx + 22, cy + 8, ri === 0 ? T.red : T.ink, { at: a, end: b });
          cx += colW[ci];
        });
        cy += m.rowH[ri];
      });
      return;
    }
    if (kind === "timeline") {
      const pts = n.points || [], lineY = y + m.lh + 18, x0 = (BW - 1640) / 2, x1 = x0 + 1640;
      const tm = splitTimes(n.at, n.end, pts.length, 0.15);
      page.paths.push({ d: wobblyLine(x0, lineY, x1 - 6, lineY, seed, 2) + ` M ${x1 - 26} ${lineY - 14} L ${x1} ${lineY} L ${x1 - 26} ${lineY + 14}`,
        color: T.grey, width: 4.5, t0: tm.first[0], t1: tm.first[1] });
      pts.forEach((p, i) => {
        const cx = x0 + 20 + m.gap * (i + 0.5), [a, b] = tm.step(i);
        page.paths.push({ d: `M ${cx - 9} ${lineY} a 9 9 0 1 0 18 0 a 9 9 0 1 0 -18 0`, color: T.red, width: 6, t0: a, t1: a + 0.2 });
        const lab = layout(tokensOf(String(p.label || "")), m.gap - 20, Math.round(m.lh / 1.32), "center");
        makeItem(page, lab, cx - (m.gap - 20) / 2, y, T.red, { at: a + 0.15, end: a + 0.15 + (b - a) * 0.35 });
        makeItem(page, m.tL[i], cx - (m.gap - 24) / 2, lineY + 22, col, { at: a + 0.15 + (b - a) * 0.38, end: b });
      });
      return;
    }
    if (kind === "flow") {
      const st = n.steps || [], x0 = (BW - 1640) / 2, H = m.h;
      const tm = splitTimes(n.at, n.end, st.length, 0);
      st.forEach((s, i) => {
        const bx = x0 + i * (m.bw + 70), [a, b] = tm.step(i);
        page.paths.push({ d: boxPath(bx, y, m.bw, H, seed + i), color: T.blue, width: 4.5, t0: a, t1: a + 0.3 });
        const L = m.sL[i];
        makeItem(page, L, bx + 15, y + (H - L.height) / 2, T.ink, { at: a + 0.3, end: b - 0.15 });
        if (i < st.length - 1) page.paths.push({ d: arrowPath(bx + m.bw + 10, y + H / 2, bx + m.bw + 60), color: T.red, width: 5, t0: b - 0.15, t1: b });
      });
    }
  }

  // ---------- timing
  function schedule(page) {
    const cps = ST.cps || 16;
    const items = page.items;
    let prev = page.start + 0.2;
    for (const it of items) { if (it.at == null) it.at = prev + 0.1; prev = it.at + 0.5; }
    const order = [...items].sort((a, b) => a.at - b.at);
    order.forEach((it, k) => {
      const nextAt = order.slice(k + 1).find((o) => !o.quick && o.at > it.at + 0.05)?.at ?? page.end - 0.5;
      let wd = it.end != null ? it.end - it.at : it.len / cps;
      wd = clamp(wd, 0.3, Math.max(0.3, it.len / 5));
      wd = Math.min(wd, Math.max(0.25, nextAt - it.at - 0.05), Math.max(0.25, page.end - 0.5 - it.at));
      it.t0 = it.at; it.t1 = it.at + wd;
      const tot = it.lines.reduce((s, l) => s + l.w, 0) || 1;
      let acc = it.t0;
      for (const l of it.lines) { const d = wd * l.w / tot; l.t0 = acc; l.t1 = acc + d; acc += d; }
    });
    for (const p of page.paths) if (p.after) { p.t0 = p.after.t1; p.t1 = p.after.t1 + 0.4; }
  }

  function inkLayer(page) {
    const svg = document.createElementNS(SVGNS, "svg");
    svg.setAttribute("class", "ink");
    svg.innerHTML = page.static.join("");
    page.el.appendChild(svg);
    const mk = (d, color, width) => {
      const p = document.createElementNS(SVGNS, "path");
      p.setAttribute("d", d); p.setAttribute("fill", "none"); p.setAttribute("stroke", color);
      p.setAttribute("stroke-width", width); p.setAttribute("stroke-linecap", "round"); p.setAttribute("stroke-linejoin", "round");
      svg.appendChild(p);
      const len = Math.max(1, p.getTotalLength());
      p.style.strokeDasharray = `${len} ${len}`; p.style.strokeDashoffset = len; p.style.visibility = "hidden";
      return { p, len };
    };
    for (const P of page.paths) Object.assign(P, mk(P.d, P.color, P.width));
    if (page.answer) {
      page.answer.circle = mk(page.answer.d, ST.answer_color || T.answer, 7);
      page.answer.tickP = mk(page.answer.tick, ST.answer_color || T.answer, 9);
    }
    if (page.think) { // timer in the middle of the header row
      const g = document.createElementNS(SVGNS, "g");
      const cx = BW / 2 + 120, cy = 58, r = 38, len = 2 * Math.PI * r;
      g.innerHTML = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${T.grey}" stroke-width="5" opacity="0.6"/>
        <circle class="arc" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${T.red}" stroke-width="7" stroke-linecap="round"
          transform="rotate(-90 ${cx} ${cy})" style="stroke-dasharray:${len} ${len}"/>
        <text class="num" x="${cx}" y="${cy + 15}" text-anchor="middle" font-family="Kalam" font-weight="700" font-size="44" fill="${T.red}"></text>
        <text x="${cx - 60}" y="${cy + 15}" text-anchor="end" font-family="Kalam" font-weight="700" font-size="44" fill="${T.ink}">${esc(ST.think_word || "सोचिए…")}</text>`;
      g.style.display = "none";
      svg.appendChild(g);
      page.think.g = g; page.think.arc = g.querySelector(".arc"); page.think.num = g.querySelector(".num"); page.think.len = len;
    }
  }

  // ---------- board surface (static, deterministic)
  function surface() {
    $("frame").style.background = T.frame;
    $("board").style.background = T.bg;
    $("board").style.boxShadow = T.chalk ? "inset 0 0 40px rgba(0,0,0,0.45)" : "inset 0 0 0 2px #b9bec4, inset 0 6px 18px rgba(0,0,0,0.10)";
    $("wipe").style.background = T.bg;
    $("eraser").style.background = T.eraser;
    const c = $("tex").getContext("2d"), r = rng(99);
    c.clearRect(0, 0, 938, 518);
    for (let i = 0; i < 45; i++) {
      const x = r() * 938, y = r() * 518, rad = 30 + r() * 140;
      const g = c.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, T.smudge); g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    if (T.chalk) { const img = c.getImageData(0, 0, 938, 518), d = img.data;
      for (let i = 0; i < d.length; i += 4) { const v = r() * 10; d[i] += v; d[i + 1] += v; d[i + 2] += v; d[i + 3] = Math.max(d[i + 3], 18); }
      c.putImageData(img, 0, 0); }
    if (T.ruled) {
      c.strokeStyle = "rgba(80,130,200,0.28)"; c.lineWidth = 1;
      for (let y = 66; y < 518; y += 27) { c.beginPath(); c.moveTo(0, y); c.lineTo(938, y); c.stroke(); }
      c.strokeStyle = "rgba(220,60,60,0.45)"; c.beginPath(); c.moveTo(38, 0); c.lineTo(38, 518); c.stroke();
    }
    $("penMarker").style.display = T.chalk ? "none" : "block";
    $("penChalk").style.display = T.chalk ? "block" : "none";
  }

  // ---------- frame
  let shown = -1;
  function showPage(i) { if (i !== shown) { if (shown >= 0) PAGES[shown].el.style.display = "none"; PAGES[i].el.style.display = "block"; shown = i; } }
  window.renderFrame = (t) => {
    let i = PAGES.findIndex((p) => t >= p.start && t < p.end);
    if (i < 0) i = t < PAGES[0].start ? 0 : PAGES.length - 1;
    showPage(i);
    const P = PAGES[i];
    const key = [i];
    let pen = null;
    for (const it of P.items) {
      for (const l of it.lines) {
        const f = t <= l.t0 ? 0 : t >= l.t1 ? 1 : smooth((t - l.t0) / (l.t1 - l.t0));
        if (f <= 0) { l.el.style.visibility = "hidden"; key.push(0); continue; }
        l.el.style.visibility = "visible";
        const hidePx = Math.round((1 - f) * (l.w + 14));
        l.el.style.clipPath = `inset(-40px ${hidePx}px -40px -40px)`;
        key.push(hidePx);
        if (f < 1) pen = { x: it.x + l.x + (l.w + 6) * f, y: it.y + l.y + l.h * 0.66, color: it.color };
        // highlighter swipes once the writing has passed the word
        l.hlEls.forEach((h) => {
          const tw = l.t0 + (l.t1 - l.t0) * h.b + 0.15;
          const g = clamp((t - tw) / 0.4, 0, 1);
          h.el.style.width = (g * h.w).toFixed(1) + "px"; key.push(Math.round(g * 50));
        });
      }
    }
    for (const p of P.paths) {
      const f = clamp((t - p.t0) / Math.max(0.01, p.t1 - p.t0), 0, 1);
      p.p.style.strokeDashoffset = (p.len * (1 - f)).toFixed(1); p.p.style.visibility = f > 0 ? "visible" : "hidden";
      key.push(Math.round(f * 100));
      if (f > 0 && f < 1 && !pen) { const pt = p.p.getPointAtLength(p.len * f); pen = { x: pt.x, y: pt.y, color: p.color }; }
    }
    if (P.answer) {
      const A = P.answer;
      const fc = clamp((t - A.at) / 0.7, 0, 1), ft = clamp((t - A.at - 0.7) / 0.35, 0, 1);
      A.circle.p.style.strokeDashoffset = (A.circle.len * (1 - smooth(fc))).toFixed(1);
      A.tickP.p.style.strokeDashoffset = (A.tickP.len * (1 - ft)).toFixed(1);
      A.circle.p.style.visibility = fc > 0 ? "visible" : "hidden"; A.tickP.p.style.visibility = ft > 0 ? "visible" : "hidden";
      const dim = ST.dim_wrong === false ? 0 : clamp((t - A.at - 1.05) / 0.4, 0, 1);
      for (const o of P.options) o.el.style.opacity = o === A.it ? 1 : (1 - T.dim * dim).toFixed(3);
      key.push(Math.round(fc * 100), Math.round(ft * 100), Math.round(dim * 100));
      const col = ST.answer_color || T.answer;
      if (fc > 0 && fc < 1) { const pt = A.circle.p.getPointAtLength(A.circle.len * smooth(fc)); pen = { x: pt.x, y: pt.y, color: col }; }
      else if (ft > 0 && ft < 1) { const pt = A.tickP.p.getPointAtLength(A.tickP.len * ft); pen = { x: pt.x, y: pt.y, color: col }; }
    }
    if (P.think) {
      const K = P.think, on = t >= K.at && t < K.stop + 0.3;
      K.g.style.display = on ? "block" : "none";
      if (on) {
        const left = clamp(K.stop - t, 0, K.secs), op = t > K.stop ? 1 - (t - K.stop) / 0.3 : Math.min(1, (t - K.at) / 0.2);
        K.arc.style.strokeDashoffset = (K.len * (1 - left / K.secs)).toFixed(1);
        K.num.textContent = String(Math.ceil(left - 1e-6));
        K.g.style.opacity = op.toFixed(2);
        key.push("k", Math.round(left * 20), Math.round(op * 20));
      }
    }
    const penEl = $("pen");
    if (pen && ST.pen !== false) {
      const wig = Math.sin(t * 37) * 2.5;
      penEl.style.display = "block";
      penEl.style.transform = `translate(${pen.x.toFixed(1)}px, ${(pen.y + wig).toFixed(1)}px)`;
      $("penTip").setAttribute("fill", pen.color); $("penCap").setAttribute("fill", pen.color);
      key.push("p", Math.round(pen.x), Math.round(pen.y + wig));
    } else penEl.style.display = "none";
    const wipe = $("wipe"), er = $("eraser");
    const we = Math.min(0.5, (P.end - P.start) * 0.2);
    if (i < PAGES.length - 1 && t > P.end - we) {
      const f = clamp((t - (P.end - we)) / we, 0, 1);
      wipe.style.display = "block"; wipe.style.clipPath = `inset(0 ${((1 - f) * 100).toFixed(2)}% 0 0)`;
      er.style.display = "block";
      er.style.transform = `translate(${(f * (BW + 230) - 230).toFixed(1)}px, ${(BH / 2 - 56 + Math.sin(f * Math.PI * 5) * 330).toFixed(1)}px) rotate(${(Math.sin(f * 20) * 6).toFixed(1)}deg)`;
      key.push("w", Math.round(f * 1000));
    } else { wipe.style.display = "none"; er.style.display = "none"; }
    return key.join(",");
  };

  // thumbnail: a fully written title page + sticker
  window.renderThumb = () => {
    const spec = B.thumbnail || {};
    const lines = (spec.lines || [{ text: plain(B.pages[0]?.lines?.[0]?.text || "प्रश्न") }]).map((l) => ({ ...l, at: -10, end: -9 }));
    const page = buildPage({ type: "title", thumb: true, start: -20, end: 1e9, lines }, PAGES.length);
    schedule(page); inkLayer(page);
    PAGES.push(page);
    showPage(PAGES.length - 1);
    window.renderFrame(1e6);
    for (const it of page.items) for (const l of it.lines) l.hlEls.forEach((h) => (h.el.style.width = h.w + "px"));
    $("pen").style.display = "none";
    if (spec.sticker) { const s = $("thumbSticker"); s.textContent = spec.sticker; s.style.display = "block";
      s.style.fontSize = "64px"; s.style.right = "60px"; s.style.top = "48px"; }
    return true;
  };

  window.__ready = (async () => {
    B = window.__EDUAI_BOARD__ || (() => { try { const saved = localStorage.getItem("eduai_studio_board"); return saved ? JSON.parse(saved) : null; } catch (_) { return null; } })() || await (await fetch("/board.json")).json();
    ST = B.style || {};
    T = THEMES[ST.theme] || THEMES.white;
    window.__fps = B.fps || 30;
    await document.fonts.load('700 50px "Kalam"', "प्रश्न अर्थव्यवस्था ABC 123 ₹");
    await document.fonts.load('400 50px "Kalam"', "प्रश्न ABC");
    await document.fonts.ready;
    surface();
    const specs = [...B.pages].sort((a, b) => a.start - b.start);
    specs.forEach((s, k) => { s.end = k + 1 < specs.length ? specs[k + 1].start : B.duration; });
    QTOTAL = Math.max(0, ...specs.filter((s) => (s.type || "question") === "question").map((s) => s.total || 0),
      specs.filter((s) => (s.type || "question") === "question").length);
    PAGES = specs.map((s, k) => buildPage(s, k));
    PAGES.forEach((p) => { schedule(p); inkLayer(p); });
    window.__fit = FIT;
    return { duration: B.duration, fps: window.__fps, pages: PAGES.length, fit: FIT };
  })();
})();
