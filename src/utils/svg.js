const SVG_NS = "http://www.w3.org/2000/svg";

// Code block berisi SVG lengkap?
export const isSvgCode = (lang, code) => {
  if (!["svg", "xml", "html", "code", ""].includes((lang || "").toLowerCase()))
    return false;
  return (
    /^\s*(<\?xml[^>]*\?>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(code) &&
    /<\/svg>\s*$/i.test(code)
  );
};

/**
 * SVG -> data URL untuk <img>.
 * Dirender lewat <img> supaya terisolasi: <script>/onclick tidak jalan dan <style> di dalam SVG
 * tidak bocor ke CSS halaman. Return "" kalau SVG tidak valid (tampilkan tab Code saja).
 */
export const svgToDataUrl = (code) => {
  let src = code.trim().replace(/^<\?xml[^>]*\?>\s*/i, "");
  // tanpa xmlns, browser tidak mau merender SVG di <img>
  src = src.replace(/<svg\b([^>]*)>/i, (tag, attrs) =>
    /\sxmlns\s*=/.test(attrs) ? tag : `<svg xmlns="${SVG_NS}"${attrs}>`,
  );

  const doc = new DOMParser().parseFromString(src, "image/svg+xml");
  const svg = doc.documentElement;
  if (doc.getElementsByTagName("parsererror").length || svg.localName !== "svg")
    return "";

  const num = (v) => parseFloat(v);
  const w = num(svg.getAttribute("width"));
  const h = num(svg.getAttribute("height"));
  const vb = (svg.getAttribute("viewBox") || "")
    .trim()
    .split(/[\s,]+/)
    .map(Number);

  if (!svg.hasAttribute("viewBox") && w > 0 && h > 0)
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  // tanpa width/height, <img> jatuh ke ukuran default 300x150 -> pakai ukuran viewBox
  if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
    if (!(w > 0)) svg.setAttribute("width", vb[2]);
    if (!(h > 0)) svg.setAttribute("height", vb[3]);
  }

  const xml = new XMLSerializer().serializeToString(svg);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
};

export const downloadText = (text, filename, type = "text/plain") => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
