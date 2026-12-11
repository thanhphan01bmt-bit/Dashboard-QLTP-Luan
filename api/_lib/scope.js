// Giới hạn dữ liệu cho tài khoản "Chỉ xem": chỉ giữ số liệu của (các) siêu thị được gán. s: 1 mã hoặc nhiều mã cách nhau dấu phẩy.
export const shopList = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
const pick = (o, s) => { const out = {}; if (o && typeof o === 'object') for (const k of shopList(s)) if (k in o) out[k] = o[k]; return out; };

// Siêu thị của tài khoản: gán trong Quản lý tài khoản; chưa gán thì thử khớp tên đăng nhập với mã user QL của siêu thị.
export function shopOf(me, data) {
  if (me.shop === 'all') return 'all';
  if (me.shop) { const ok = shopList(me.shop).filter((s) => data && data.shops && data.shops[s]); return ok.length ? ok.join(',') : null; }
  const shops = (data && data.shops) || {};
  const hit = Object.keys(shops).find((s) => shops[s] && shops[s].ql && String(shops[s].ql) === me.u);
  return hit || null;
}

const month = (m, s) => {
  if (!m || typeof m !== 'object') return m;
  const out = { ...m };
  for (const k of ['daily', 'cat', 'bills', 'fday']) if (m[k]) out[k] = pick(m[k], s);
  if (m.cd) { const cd = {}; for (const d in m.cd) cd[d] = pick(m.cd[d], s); out.cd = cd; }
  if (m.catLast) out.catLast = { ...m.catLast, s: pick(m.catLast.s, s) };
  return out;
};

export function filterShop(d, s) {
  const out = { ...d, shops: pick(d.shops, s), aug: month(d.aug, s), sep: month(d.sep, s) };
  const S = new Set(shopList(s));
  if (Array.isArray(d.fresh)) out.fresh = d.fresh.filter((r) => S.has(r[0]));
  if (d.loss) {
    const L = d.loss, nl = { ...L, rows: pick(L.rows, s), daily: pick(L.daily, s) };
    const codes = new Set();
    if (L.pr) { nl.pr = pick(L.pr, s); for (const k in nl.pr) (nl.pr[k] || []).forEach((a) => codes.add(a[0])); }
    if (L.prd) { nl.prd = { ...L.prd, s: pick(L.prd.s, s) }; for (const k in nl.prd.s || {}) (nl.prd.s[k] || []).forEach((a) => codes.add(a[0])); }
    if (L.px) { nl.px = pick(L.px, s); for (const k in nl.px) Object.keys(nl.px[k] || {}).forEach((c) => codes.add(c)); }
    if (L.prod) { nl.prod = {}; for (const c of codes) if (L.prod[c]) nl.prod[c] = L.prod[c]; }
    if (L.cpd) nl.cpd = pick(L.cpd, s);
    if (L.last) nl.last = { ...L.last, rows: pick(L.last.rows, s), pr: L.last.pr ? pick(L.last.pr, s) : null, ...(L.last.px ? { px: pick(L.last.px, s) } : {}) };
    if (L.p7) { const q = {}; for (const k in L.p7) q[k] = pick(L.p7[k], s); nl.p7 = q; }
    if (L.pcd) { const pd = {}; for (const k in L.pcd) pd[k] = pick(L.pcd[k], s); nl.pcd = pd; }
    out.loss = nl;
  }
  if (d.ytd && d.ytd.mon) {
    const mon = {};
    for (const m in d.ytd.mon) mon[m] = pick(d.ytd.mon[m], s);
    out.ytd = { ...d.ytd, mon };
    if (d.ytd.dd) { const dd = {}; for (const m in d.ytd.dd) dd[m] = pick(d.ytd.dd[m], s); out.ytd.dd = dd; }
    if (d.ytd.pt) { const pt = {}; for (const m in d.ytd.pt) { pt[m] = {}; for (const k in d.ytd.pt[m]) pt[m][k] = pick(d.ytd.pt[m][k], s); } out.ytd.pt = pt; }
  }
  if (d.stock && d.stock.sh) { out.stock = { ...d.stock, sh: pick(d.stock.sh, s), L: pick(d.stock.L || {}, s) }; }
  if (Array.isArray(d.pcs)) out.pcs = d.pcs.map((c) => (c && c.tb ? { ...c, tb: { ...c.tb, s: pick(c.tb.s || {}, s) } } : c));
  if (d.catm) { const cm = {}; for (const k in d.catm) cm[k] = { ...d.catm[k], c: pick(d.catm[k].c, s) }; out.catm = cm; }
  if (d.lossm) { const lm = {}; for (const k in d.lossm) { lm[k] = { ...d.lossm[k], q: pick(d.lossm[k].q, s) }; if (d.lossm[k].p) lm[k].p = pick(d.lossm[k].p, s); if (d.lossm[k].te) lm[k].te = { ...d.lossm[k].te, s: pick(d.lossm[k].te.s || {}, s) }; } out.lossm = lm; }
  if (d.hs) { const hs = {}; for (const k in d.hs) hs[k] = (d.hs[k] || []).map((e) => [e[0], pick(e[1], s)]); out.hs = hs; }
  if (d.ly && d.ly.mon) {
    const mon = {}, day = {};
    for (const m in d.ly.mon) mon[m] = pick(d.ly.mon[m], s);
    for (const m in d.ly.day || {}) day[m] = pick(d.ly.day[m], s);
    out.ly = { ...d.ly, mon, day };
  }
  return out;
}
