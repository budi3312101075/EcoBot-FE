import { memo, useMemo, useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import "../../css/markdown-extra.css";
import { parseInline, parseMarkdown } from "../../utils/markdown";
import { highlight } from "../../utils/hightlight";
import { isSvgCode, svgToDataUrl, downloadText } from "../../utils/svg";
import useCopyFeedback from "../../hooks/useCopyFeedback";

/* ---------- Math (KaTeX) ---------- */
// Output KaTeX dibuat dari string TeX dengan trust:false (tanpa \href, \url, dll.)
const MathTex = ({ tex, display, block = false }) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode: display,
        throwOnError: false,
        strict: "ignore",
        trust: false,
        output: "htmlAndMathml",
      });
    } catch {
      return null;
    }
  }, [tex, display]);

  if (html == null) return <code>{tex}</code>;
  if (block)
    return (
      <div className="math-block" dangerouslySetInnerHTML={{ __html: html }} />
    );
  return (
    <span
      className={display ? "math-block math-block-inline" : "math-inline"}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

/* ---------- Inline ---------- */
const renderInline = (nodes) =>
  nodes.map((n, i) => {
    switch (n.t) {
      case "code":
        return <code key={i}>{n.v}</code>;
      case "math":
        return <MathTex key={i} tex={n.v} display={n.display} />;
      case "strong":
        return <strong key={i}>{renderInline(n.c)}</strong>;
      case "em":
        return <em key={i}>{renderInline(n.c)}</em>;
      case "img":
        return (
          <a key={i} href={n.src} target="_blank" rel="noopener noreferrer">
            <img src={n.src} alt={n.alt} loading="lazy" className="aqr-img" />
          </a>
        );
      case "a":
        return (
          <a key={i} href={n.href} target="_blank" rel="noopener noreferrer">
            {renderInline(n.c)}
          </a>
        );
      case "doc":
        return (
          <a key={i} href={n.href} target="_blank" rel="noopener noreferrer">
            {n.v}
          </a>
        );
      default:
        return n.v;
    }
  });

const Inline = ({ text }) => <>{renderInline(parseInline(text))}</>;

/* ---------- Code ---------- */
const CopyButton = ({ text }) => {
  const [copied, copy] = useCopyFeedback();
  return (
    <button type="button" onClick={() => copy(text)}>
      {copied ? (
        <>
          <i className="fa-solid fa-check text-emerald-400"></i> Copied
        </>
      ) : (
        <>
          <i className="fa-regular fa-copy"></i> Copy
        </>
      )}
    </button>
  );
};

const HighlightedPre = ({ lang, code }) => {
  const html = useMemo(() => highlight(code, lang), [code, lang]);
  return (
    <pre>
      {html ? (
        <code className="hljs" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <code>{code}</code>
      )}
    </pre>
  );
};

const PlainCode = ({ lang, code, pending = false }) => (
  <div className="code">
    <div className="code-h">
      <span>
        {lang}
        {pending && <i className="spin code-spin"></i>}
      </span>
      <CopyButton text={code} />
    </div>
    <HighlightedPre lang={lang} code={code} />
  </div>
);

const SvgBlock = ({ code }) => {
  const src = useMemo(() => svgToDataUrl(code), [code]);
  const [tab, setTab] = useState("preview");
  const showPreview = tab === "preview" && src;

  return (
    <div className="code">
      <div className="code-h">
        <div className="code-tabs">
          <button
            type="button"
            className={showPreview ? "active" : ""}
            disabled={!src}
            title={src ? "" : "SVG tidak valid, tidak bisa di-preview"}
            onClick={() => setTab("preview")}
          >
            <i className="fa-regular fa-eye"></i> Preview
          </button>
          <button
            type="button"
            className={!showPreview ? "active" : ""}
            onClick={() => setTab("code")}
          >
            <i className="fa-solid fa-code"></i> Code
          </button>
        </div>
        <div className="code-actions">
          <button
            type="button"
            onClick={() => downloadText(code, "ecobot.svg", "image/svg+xml")}
          >
            <i className="fa-solid fa-download"></i> SVG
          </button>
          <CopyButton text={code} />
        </div>
      </div>
      {showPreview ? (
        <div className="svg-prev">
          <img src={src} alt="SVG preview" />
        </div>
      ) : (
        <HighlightedPre lang="svg" code={code} />
      )}
    </div>
  );
};

const CodeBlock = ({ lang, code, closed = true }) => {
  if (closed && isSvgCode(lang, code)) return <SvgBlock code={code} />;
  return <PlainCode lang={lang} code={code} pending={!closed} />;
};

/* ---------- Block ---------- */
const Block = ({ b }) => {
  switch (b.t) {
    case "code":
      return <CodeBlock lang={b.lang} code={b.code} closed={b.closed} />;
    case "svg":
      return b.closed ? (
        <SvgBlock code={b.code} />
      ) : (
        <PlainCode lang="svg" code={b.code} pending />
      );
    case "math":
      return b.closed ? (
        <MathTex tex={b.tex} display block />
      ) : (
        <div className="math-pending">{b.tex}</div>
      );
    case "table":
      return (
        <div className="tbl">
          <table>
            <thead>
              <tr>
                {b.head.map((h, i) => (
                  <th key={i}>
                    <Inline text={h} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, ri) => (
                <tr key={ri}>
                  {r.map((c, ci) => (
                    <td key={ci}>
                      <Inline text={c} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "h": {
      const Tag = `h${b.level}`;
      return (
        <Tag>
          <Inline text={b.text} />
        </Tag>
      );
    }
    case "list": {
      const Tag = b.ordered ? "ol" : "ul";
      return (
        <Tag>
          {b.items.map((x, i) => (
            <li key={i}>
              <Inline text={x} />
            </li>
          ))}
        </Tag>
      );
    }
    default:
      return (
        <p>
          {b.lines.map((l, i) => (
            <span key={i}>
              {i > 0 && <br />}
              <Inline text={l} />
            </span>
          ))}
        </p>
      );
  }
};

// Markdown -> elemen React. Teks biasa di-escape React; HTML hanya dari KaTeX & highlight.js
// (keduanya meng-escape input), SVG dirender terisolasi lewat <img>.
const MarkdownRenderer = ({ content }) => {
  const blocks = useMemo(() => parseMarkdown(content), [content]);
  return (
    <>
      {blocks.map((b, i) => (
        <Block key={i} b={b} />
      ))}
    </>
  );
};

export default memo(MarkdownRenderer);
