// Export helpers: a tiny dependency-free PDF writer (text tables), a canvas PNG renderer, and a save
// function that uses the Claude artifact "downloads" capability when hosted there, or a normal
// browser download when the app runs on its own.

const ascii = (s) =>
  String(s ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/₹/g, 'Rs ')
    .replace(/[–—]/g, '-')
    .replace(/[·•]/g, '|')
    .replace(/✈/g, '(OS)')
    .replace(/[^\x20-\x7e]/g, '');

let dlPromise = null;
function downloadsNs() {
  if (!dlPromise) {
    const use = typeof window !== 'undefined' && window.claude && window.claude.use;
    dlPromise = use
      ? Promise.race([window.claude.use('downloads').catch(() => null), new Promise((r) => setTimeout(() => r(null), 4000))])
      : Promise.resolve(null);
  }
  return dlPromise;
}

/** Returns 'saved' | 'declined' | 'downloaded'. Throws on a hard failure. */
export async function saveFile(filename, blob) {
  const ns = await downloadsNs();
  if (ns) {
    try {
      await ns.save({ filename, data: blob });
      return 'saved';
    } catch (e) {
      if (e && e.code === 'declined') return 'declined';
      if (e && e.code === 'rate_limited') throw new Error('Another save is already waiting for confirmation.');
      if (e && !['unavailable', 'not_granted', 'capability_disabled', 'capability_removed'].includes(e.code)) throw new Error(e.message || 'Save failed');
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return 'downloaded';
}

/**
 * doc = { title, subtitle, sections: [{ heading, columns: [{label, width}], rows: [[...]], note }] }
 * widths are in points; page is A4 landscape (842 x 595).
 */
export function buildPdf(doc) {
  const W = 842, H = 595, M = 36, LH = 13;
  const pages = [];
  let ops = [];
  let y = H - M;
  const text = (x, yy, str, size = 9, bold = false) => {
    const s = ascii(str).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
    ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x.toFixed(1)} ${yy.toFixed(1)} Td (${s}) Tj ET`);
  };
  const newPage = () => {
    if (ops.length) pages.push(ops.join('\n'));
    ops = [];
    y = H - M;
  };
  const need = (h) => { if (y - h < M) newPage(); };
  const fit = (str, width, size) => {
    let s = ascii(str);
    const max = Math.floor(width / (size * 0.5));
    return s.length > max ? s.slice(0, Math.max(1, max - 1)) + '.' : s;
  };
  text(M, y, doc.title, 16, true); y -= 20;
  if (doc.subtitle) { text(M, y, doc.subtitle, 9); y -= 18; }
  for (const sec of doc.sections) {
    need(LH * 3);
    text(M, y, sec.heading, 12, true); y -= 16;
    if (sec.note) { text(M, y, sec.note, 8); y -= 12; }
    const head = () => {
      let x = M;
      for (const c of sec.columns) { text(x, y, fit(c.label, c.width - 4, 8), 8, true); x += c.width; }
      y -= 4;
      ops.push(`0.6 G ${M} ${y.toFixed(1)} m ${W - M} ${y.toFixed(1)} l S 0 G`);
      y -= LH - 2;
    };
    head();
    for (const r of sec.rows) {
      if (y - LH < M) { newPage(); head(); }
      let x = M;
      r.forEach((cell, i) => { text(x, y, fit(cell, sec.columns[i].width - 4, 9), 9); x += sec.columns[i].width; });
      y -= LH;
    }
    y -= 10;
  }
  newPage();
  // assemble objects
  const objs = [];
  objs.push('<< /Type /Catalog /Pages 2 0 R >>');
  const kids = pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ');
  objs.push(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  pages.forEach((content, i) => {
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`);
    objs.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });
  let out = '%PDF-1.4\n';
  const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const o of offs) out += `${String(o).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([out], { type: 'application/pdf' });
}

/** Same doc shape, drawn on a canvas in the app's dark theme. */
export function buildPng(doc) {
  const scale = 2, W = 1100, PAD = 28, LH = 22;
  const rowsTotal = doc.sections.reduce((s, sec) => s + sec.rows.length + 3 + (sec.note ? 1 : 0), 0);
  const H = PAD * 2 + 70 + rowsTotal * LH;
  const cv = document.createElement('canvas');
  cv.width = W * scale; cv.height = H * scale;
  const g = cv.getContext('2d');
  g.scale(scale, scale);
  g.fillStyle = '#07090f'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#22e39a'; g.fillRect(0, 0, 6, H);
  let y = PAD + 18;
  g.fillStyle = '#ffffff'; g.font = '800 22px Inter, system-ui, sans-serif'; g.fillText(doc.title, PAD, y); y += 24;
  if (doc.subtitle) { g.fillStyle = '#94a3b8'; g.font = '13px Inter, system-ui, sans-serif'; g.fillText(doc.subtitle, PAD, y); }
  y += 30;
  const k = (W - PAD * 2) / doc.sections[0].columns.reduce((s, c) => s + c.width, 0);
  for (const sec of doc.sections) {
    const kk = (W - PAD * 2) / sec.columns.reduce((s, c) => s + c.width, 0) || k;
    g.fillStyle = '#22e39a'; g.font = '700 15px Inter, system-ui, sans-serif'; g.fillText(sec.heading, PAD, y); y += LH;
    if (sec.note) { g.fillStyle = '#94a3b8'; g.font = '12px Inter, system-ui, sans-serif'; g.fillText(sec.note, PAD, y); y += LH; }
    let x = PAD;
    g.fillStyle = '#94a3b8'; g.font = '700 11px Inter, system-ui, sans-serif';
    for (const c of sec.columns) { g.fillText(c.label.toUpperCase(), x, y, c.width * kk - 6); x += c.width * kk; }
    g.fillStyle = '#222c40'; g.fillRect(PAD, y + 6, W - PAD * 2, 1); y += LH;
    sec.rows.forEach((r, ri) => {
      if (ri % 2) { g.fillStyle = '#0c111c'; g.fillRect(PAD - 4, y - 15, W - PAD * 2 + 8, LH); }
      x = PAD;
      g.font = '13px Inter, system-ui, sans-serif';
      r.forEach((cell, i) => { g.fillStyle = i === 0 ? '#ffffff' : '#cbd5e1'; g.fillText(String(cell ?? ''), x, y, sec.columns[i].width * kk - 6); x += sec.columns[i].width * kk; });
      y += LH;
    });
    y += LH / 2;
  }
  return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
}
