import { DOC_PATTERN, docUrl } from "./constants";

/* ---------- Inline ---------- */
// Named group supaya urutan tidak bergeser saat pola baru ditambah.
// gambar yang diizinkan: /aqr-img/... dan /subassy-img/... (path relatif ke backend)
const inlineRegex = () =>
  new RegExp(
    [
      "`(?<code>[^`]+)`",
      // $$...$$ dan \[...\] di tengah baris -> display math
      "\\$\\$(?<mathB>[^$]+?)\\$\\$",
      "\\\\\\[(?<mathBr>[\\s\\S]+?)\\\\\\]",
      // \(...\) inline
      "\\\\\\((?<mathP>[\\s\\S]+?)\\\\\\)",
      // $...$ inline (tidak kena harga seperti "$5 dan $10")
      "(?<![\\\\$\\w])\\$(?<mathD>[^\\s$](?:[^$\\n]*?[^\\s$])?)\\$(?![\\w$])",
      "!\\[(?<imgAlt>[^\\]]*)\\]\\((?<imgSrc>\\/(?:aqr|subassy)-img\\/[^)\\s]+)\\)",
      "\\[(?<linkText>[^\\]]+)\\]\\((?<linkHref>https?:\\/\\/[^)\\s]+)\\)",
      "\\*\\*(?<bold>[^*]+)\\*\\*",
      "\\*(?<ital>[^*\\s][^*]*)\\*",
      `(?<doc>${DOC_PATTERN})`,
    ].join("|"),
    "g",
  );

// Menghasilkan AST inline (bukan HTML string) sehingga aman dirender oleh React.
export const parseInline = (s, { linkDoc = true } = {}) => {
  const nodes = [];
  const re = inlineRegex();
  let last = 0;
  let m;
  while ((m = re.exec(s))) {
    const g = m.groups;
    if (g.doc !== undefined && !linkDoc) continue; // nomor dokumen di dalam link: biarkan sebagai teks
    if (m.index > last) nodes.push({ t: "text", v: s.slice(last, m.index) });

    if (g.code !== undefined) nodes.push({ t: "code", v: g.code });
    else if (g.mathB !== undefined)
      nodes.push({ t: "math", v: g.mathB.trim(), display: true });
    else if (g.mathBr !== undefined)
      nodes.push({ t: "math", v: g.mathBr.trim(), display: true });
    else if (g.mathP !== undefined)
      nodes.push({ t: "math", v: g.mathP.trim(), display: false });
    else if (g.mathD !== undefined)
      nodes.push({ t: "math", v: g.mathD.trim(), display: false });
    else if (g.imgSrc !== undefined)
      nodes.push({ t: "img", alt: g.imgAlt, src: g.imgSrc });
    else if (g.linkHref !== undefined)
      nodes.push({
        t: "a",
        href: g.linkHref,
        c: parseInline(g.linkText, { linkDoc: false }),
      });
    else if (g.bold !== undefined)
      nodes.push({ t: "strong", c: parseInline(g.bold, { linkDoc }) });
    else if (g.ital !== undefined)
      nodes.push({ t: "em", c: parseInline(g.ital, { linkDoc }) });
    else nodes.push({ t: "doc", v: g.doc, href: docUrl(g.doc) });

    last = m.index + m[0].length;
  }
  if (last < s.length) nodes.push({ t: "text", v: s.slice(last) });
  return nodes;
};

/* ---------- Block ---------- */
const isRow = (s) => /^\s*\|.*\|\s*$/.test(s || "");
const isSep = (s) =>
  /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(s || "");
const cells = (r) =>
  r
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

const FENCE_OPEN = /^\s*```([\w+#.-]*)/;
const FENCE_CLOSE = /^\s*```\s*$/;
const SVG_OPEN = /^\s*(<\?xml[^>]*\?>\s*)?<svg[\s>]/i;
const MATH_DELIMS = [
  { open: "$$", close: "$$" },
  { open: "\\[", close: "\\]" },
];

export const parseMarkdown = (src) => {
  const out = [];
  const lines = src.split("\n");
  let i = 0;
  let list = null;
  let para = [];

  const flushP = () => {
    if (para.length) {
      out.push({ t: "p", lines: para });
      para = [];
    }
  };
  const flushL = () => {
    if (list) {
      out.push({ t: "list", ordered: list.t === "ol", items: list.items });
      list = null;
    }
  };
  const flush = () => {
    flushP();
    flushL();
  };

  while (i < lines.length) {
    const l = lines[i];
    const t = l.trim();

    /* Code fence (closed=false selama streaming belum sampai ``` penutup) */
    const f = l.match(FENCE_OPEN);
    if (f) {
      flush();
      const code = [];
      let closed = false;
      i++;
      while (i < lines.length) {
        if (FENCE_CLOSE.test(lines[i])) {
          closed = true;
          i++;
          break;
        }
        code.push(lines[i]);
        i++;
      }
      out.push({
        t: "code",
        lang: (f[1] || "code").toLowerCase(),
        code: code.join("\n"),
        closed,
      });
      continue;
    }

    /* SVG mentah tanpa code fence */
    if (SVG_OPEN.test(l)) {
      flush();
      const buf = [];
      let closed = false;
      while (i < lines.length) {
        buf.push(lines[i]);
        if (/<\/svg>/i.test(lines[i])) {
          closed = true;
          i++;
          break;
        }
        i++;
      }
      out.push({ t: "svg", code: buf.join("\n").trim(), closed });
      continue;
    }

    /* Math block: $$ ... $$ atau \[ ... \] */
    const md = MATH_DELIMS.find((d) => t.startsWith(d.open));
    if (md) {
      const first = t.slice(md.open.length);
      const end = first.indexOf(md.close);
      if (end === -1) {
        flush();
        const buf = [first];
        let closed = false;
        i++;
        while (i < lines.length) {
          const k = lines[i].indexOf(md.close);
          if (k !== -1) {
            buf.push(lines[i].slice(0, k));
            closed = true;
            i++;
            break;
          }
          buf.push(lines[i]);
          i++;
        }
        out.push({ t: "math", tex: buf.join("\n").trim(), closed });
        continue;
      }
      if (!first.slice(end + md.close.length).trim()) {
        flush();
        out.push({ t: "math", tex: first.slice(0, end).trim(), closed: true });
        i++;
        continue;
      }
      // ada teks setelah penutup -> biarkan jadi paragraf (ditangani parseInline)
    }

    if (isRow(l) && isSep(lines[i + 1])) {
      flush();
      const head = cells(l);
      i += 2;
      const rows = [];
      while (i < lines.length && isRow(lines[i])) {
        rows.push(cells(lines[i]));
        i++;
      }
      out.push({ t: "table", head, rows });
      continue;
    }

    let m;
    if (!t) {
      flush();
    } else if ((m = l.match(/^(#{1,4})\s+(.*)/))) {
      flush();
      out.push({ t: "h", level: m[1].length < 3 ? 3 : 4, text: m[2] });
    } else if ((m = l.match(/^\s*[-*]\s+(.*)/))) {
      flushP();
      if (!list || list.t !== "ul") {
        flushL();
        list = { t: "ul", items: [] };
      }
      list.items.push(m[1]);
    } else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) {
      flushP();
      if (!list || list.t !== "ol") {
        flushL();
        list = { t: "ol", items: [] };
      }
      list.items.push(m[1]);
    } else {
      flushL();
      para.push(l);
    }
    i++;
  }
  flush();
  return out;
};

/* Qwen3 mengirim <think>...</think> sebelum jawaban */
export const parseThink = (raw) => {
  const m = raw.match(/^\s*<think>([\s\S]*?)(<\/think>|$)/);
  if (!m) return { think: "", ans: raw.trim(), open: false };
  return {
    think: m[1].trim(),
    ans: raw.slice(m[0].length).trim(),
    open: !m[2],
  };
};
