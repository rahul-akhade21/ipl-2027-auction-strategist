// UI audit: page scroll, clipped content, select text truncation, ellipsis, content escaping its box, overlapping text.
const { chromium } = require('playwright');
const WIDTHS = (process.env.WIDTHS || '320,360,390,414,600,768,820,1024,1180,1280,1366,1440,1920').split(',').map(Number);
const FONT = process.env.FONT || 'default'; // 'wide' forces wide fallback fonts like a Windows PC without Inter
const SHOTS = process.env.SHOTS || '';
const AUDIT = () => {
  const out = [];
  const W = document.documentElement.clientWidth;
  const name = (el) => {
    const t = (el.innerText || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    const c = (el.className?.baseVal ?? el.className ?? '').toString().split(' ').slice(0, 4).join('.');
    return `${el.tagName.toLowerCase()}.${c} "${t}"`;
  };
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  if (document.documentElement.scrollWidth > W + 1) out.push(`PAGE-SCROLL ${document.documentElement.scrollWidth}>${W}`);
  const all = [...document.querySelectorAll('body *')].filter(vis);
  const cv = document.createElement('canvas').getContext('2d');
  for (const el of all) {
    const cs = getComputedStyle(el);
    if (el.closest('svg')) continue;
    // select: does the chosen option text fit?
    if (el.tagName === 'SELECT') {
      cv.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const txt = el.options[el.selectedIndex]?.text || '';
      const avail = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const need = cv.measureText(txt).width;
      if (need > avail + 0.5) out.push(`SELECT-CUT ${name(el)} need ${need.toFixed(0)} have ${avail.toFixed(0)}`);
      continue;
    }
    if (el.tagName === 'INPUT') {
      if (el.type === 'text' || el.type === 'number' || el.type === '' ) {
        cv.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const txt = el.value || el.placeholder || '';
        const avail = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        if (cv.measureText(txt).width > avail + 0.5) out.push(`INPUT-CUT ${name(el)} "${txt.slice(0,30)}"`);
      }
      continue;
    }
    const ox = cs.overflowX, scrollable = ox === 'auto' || ox === 'scroll';
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) out.push(`ELLIPSIS ${name(el)}`);
    else if (!scrollable && (ox === 'hidden' || ox === 'clip') && el.scrollWidth > el.clientWidth + 1 && el.tagName !== 'BODY') out.push(`CLIPPED-X ${name(el)} ${el.scrollWidth}>${el.clientWidth}`);
    if (scrollable && el.scrollWidth > el.clientWidth + 1 && !el.closest('.fixed')) out.push(`HSCROLL ${name(el)} ${el.scrollWidth}>${el.clientWidth}`);
    // text escaping its box (visible overflow) for boxes that draw a border or background
    const boxy = cs.borderTopWidth !== '0px' || (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent');
    if (boxy && ox === 'visible' && el.children.length < 60) {
      const r = el.getBoundingClientRect();
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n; while ((n = walker.nextNode())) {
        if (!n.textContent.trim()) continue;
        const p = n.parentElement; if (!vis(p) || p.closest('.fixed') !== el.closest('.fixed')) continue;
        let inner = false; for (let a = p; a && a !== el; a = a.parentElement) { const c2 = getComputedStyle(a); if (c2.overflowX !== 'visible') { inner = true; break; } } if (inner) continue;
        const range = document.createRange(); range.selectNodeContents(n);
        for (const tr of range.getClientRects()) {
          if (tr.right > r.right + 1 || tr.left < r.left - 1) { out.push(`ESCAPES ${name(el)} text "${n.textContent.trim().slice(0, 20)}" by ${Math.max(tr.right - r.right, r.left - tr.left).toFixed(0)}px`); break; }
        }
      }
    }
    if (hasText && (el.tagName === 'BUTTON' || el.tagName === 'A') && el.scrollWidth > el.clientWidth + 1) out.push(`BUTTON-CUT ${name(el)}`);
  }
  // money values split across two lines (e.g. '₹1.2' / 'Cr')
  { const tw2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let m;
    while ((m = tw2.nextNode())) {
      const p = m.parentElement; if (!p || !vis(p) || p.closest('select,option,datalist')) continue;
      const re = /₹[\d.]+[\s\u00a0]?(Cr|L)/g; let mm;
      while ((mm = re.exec(m.textContent))) {
        const rg = document.createRange(); rg.setStart(m, mm.index); rg.setEnd(m, mm.index + mm[0].length);
        const tops = new Set([...rg.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top)));
        if (tops.size > 1) out.push(`MONEY-WRAP "${mm[0]}" in ${name(p)}`);
      } } }
  // overlapping text runs
  const runs = [];
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n; while ((n = tw.nextNode())) {
    if (!n.textContent.trim()) continue;
    const p = n.parentElement; if (!p || !vis(p) || p.closest('select,option,svg,datalist')) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    // clip to scrolling/overflow-hidden ancestors so scrolled-away text isn't counted
    let clip = { left: -1e9, top: -1e9, right: 1e9, bottom: 1e9 };
    for (let a = p.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') { const ar = a.getBoundingClientRect(); clip = { left: Math.max(clip.left, ar.left), top: Math.max(clip.top, ar.top), right: Math.min(clip.right, ar.right), bottom: Math.min(clip.bottom, ar.bottom) }; }
    }
    for (const r0 of range.getClientRects()) {
      const r = { left: Math.max(r0.left, clip.left), top: Math.max(r0.top, clip.top), right: Math.min(r0.right, clip.right), bottom: Math.min(r0.bottom, clip.bottom) };
      if (r.right - r.left > 2 && r.bottom - r.top > 2) runs.push({ r, n, layer: p.closest('.fixed,.sticky,[role=dialog],.absolute.z-50') });
    }
  }
  const seen = new Set();
  for (let i = 0; i < runs.length; i++) for (let j = i + 1; j < runs.length; j++) {
    const a = runs[i], b = runs[j];
    if (a.n === b.n || a.layer !== b.layer) continue;
    const ix = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
    const iy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (ix > 2 && iy > 3) { const k = a.n.textContent.trim().slice(0, 15) + '|' + b.n.textContent.trim().slice(0, 15); if (!seen.has(k)) { seen.add(k); out.push(`OVERLAP "${k}"`); } }
  }
  return out;
};
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}) });
  const summary = {};
  for (const w of WIDTHS) {
    const ctx = await b.newContext({ viewport: { width: w, height: w < 700 ? 820 : 900 } });
    const pg = await ctx.newPage();
    const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto('http://localhost:4173/');
    if (FONT === 'wide') await pg.addStyleTag({ content: `*{font-family:"DejaVu Sans",Verdana,sans-serif !important} .stat,.stat *,[class*="font-mono"]{font-family:"DejaVu Sans Mono",monospace !important}` });
    await pg.evaluate(() => localStorage.clear());
    const issues = [];
    const check = async (state) => { await pg.waitForTimeout(150); for (const x of await pg.evaluate(AUDIT)) issues.push(`[${state}] ${x}`); if (SHOTS) await pg.screenshot({ path: `${SHOTS}_${w}_${state}.png`, fullPage: true }); };
    // Final (post-auction) mode: Auction Result, All Players, Best XI, Unsold Scout.
    await check('R');
    await pg.click('button:has-text("Model vs. actual")'); await check('R-model');
    await pg.click('button:has-text("Unsold players")'); await check('R-unsold');
    await pg.click('button:has-text("All Players")'); await check('P');
    await pg.fill('input[aria-label="Search IPL 2027 players"]', 'sharma'); await check('P-search');
    await pg.selectOption('select[aria-label="Sort and nationality"]', 'os|team'); await check('P-overseas');
    for (const team of ['MI', 'GT', 'LSG']) {
      await pg.selectOption('select[aria-label="Franchise"]', team);
      await pg.click('button:has-text("Unsold Scout")');
      if (team === 'MI') { await pg.click('button:has-text("Squad (")'); }
      await check(`${team}-A`);
    }
    await pg.click('button:has-text("Best XI")'); await check('D');
    await pg.click('button:has-text("Unsold Scout")');
    const cmp = pg.locator('button:has-text("Compare")');
    if (await cmp.count() > 1) {
      await cmp.nth(0).click(); await cmp.nth(1).click({ force: true });
      const exp = pg.locator('button[aria-expanded=false]'); if (await exp.count()) await exp.click();
      await check('compare');
      await pg.click('button:has-text("Close")');
    }
    await pg.fill('input[aria-label="Search players by name"]', 'a'); await check('search-dropdown');
    await pg.fill('input[aria-label="Search players by name"]', 'pathirana'); await pg.keyboard.press('Enter'); await check('profile');
    await pg.keyboard.press('Escape');
    await pg.fill('input[aria-label="Search players by name"]', 'gaikwad'); await pg.keyboard.press('Enter'); await check('search-retained');
    if (errs.length) issues.push('JS ' + errs.join(';'));
    summary[w] = issues;
    await ctx.close();
  }
  await b.close();
  let total = 0;
  for (const [w, is] of Object.entries(summary)) { total += is.length; console.log(`== ${w}px: ${is.length}`); for (const i of [...new Set(is)].slice(0, 40)) console.log('  ' + i); }
  console.log('TOTAL', total);
})().catch((e) => { console.error('AUDIT FAIL', e.message.split('\n')[0]); process.exit(1); });
