// Bot LINE hỏi đáp bằng Claude: khi có người tag bot trong nhóm, gửi câu hỏi + số liệu dashboard cho Claude rồi trả lời.
// Cần biến môi trường trên Vercel: ANTHROPIC_API_KEY (tạo ở console.anthropic.com).
// Tùy chọn: ANTHROPIC_MODEL (mặc định claude-haiku-5-5), LINE_ASK_LIMIT (số câu mỗi người mỗi ngày, mặc định 20).
import { base, warnings, vnNow } from './summary.js';
import { readJSON, writeJSON } from './store.js';

const nf = (d) => new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: d });
const f1 = nf(1);
const tr = (v) => f1.format(Math.round((v || 0) / 1e5) / 10) + ' tr';
const pct = (v) => (v == null || !isFinite(v) ? '—' : f1.format(v * 100) + '%');
const THS = (c) => /^th[uủ]y h[aả]i s[aả]n/i.test(String(c).normalize('NFC'));
const EGG = (c) => /^tr[uứ]ng/i.test(String(c).normalize('NFC'));
const nk = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
const STOCK_EX = ['thucphamtuoisong', 'trangthietbiyte', 'vattubhx', 'dungcunhabep', 'kemcacloai', 'bhxhangkhuyenmai', 'thitgiacamgiasuc', 'thuyhaisan', 'dungcugiadinh', 'phieumuahangdientu', 'thietbiit', 'phukienit', 'dichvuxaydungvabaotri', 'lamdep'];

// Tóm tắt số liệu dashboard thành văn bản gọn cho Claude đọc.
export function buildContext(data, meta) {
  const B = base(data, meta), { D, SH, name, dl, cum, goal, M, Y, DIM, d9, newS, NEWG, upAt } = B;
  const out = [];
  const shopLbl = (s) => { const o = D.shops[s] || {}; return `${o.name || s} (mã ${s}${o.qlName ? ', QL ' + o.qlName : ''})`; };
  out.push(`Khu vực QLTP Luân – chuỗi Bách Hóa Xanh, ${SH.length} siêu thị. Tháng ${M}/${Y} (${DIM} ngày).`);
  out.push(`Doanh thu (DT) có số đến ngày ${d9}/${M}${upAt ? `, ngày ${d9} cập nhật đến ${upAt} (chưa hết ngày)` : ''}. Mục tiêu tháng = DT tháng trước × (1 + ${f1.format(B.g * 100)}%); siêu thị mới: 30 tr/ngày.`);
  if (meta && meta.updatedAt) out.push(`Dashboard lưu lúc ${new Date(meta.updatedAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}.`);
  // 1. doanh thu
  if (d9) {
    out.push('', `## Doanh thu theo siêu thị (DT ngày ${d9}/${M} | cần đạt ngày ${d9} | % đạt ngày | lũy kế tháng | mục tiêu tháng | % mục tiêu tháng | so tiến độ)`);
    const left = DIM - d9 + 1; let T = { day: 0, need: 0, c: 0, G: 0 };
    const R = SH.map((s) => { const day = dl(s, d9), G = goal(s), need = newS(s) ? NEWG : Math.max(0, (G - cum(s, d9 - 1)) / left), c = cum(s, d9); return { s, day, need, c, G, gap: c - G * d9 / DIM }; }).sort((a, b) => (b.need ? b.day / b.need : 0) - (a.need ? a.day / a.need : 0));
    R.forEach((r, i) => { T.day += r.day; T.need += r.need; T.c += r.c; T.G += r.G; out.push(`${i + 1}. ${shopLbl(r.s)}: ${tr(r.day)} | ${tr(r.need)} | ${pct(r.need ? r.day / r.need : null)} | ${tr(r.c)} | ${tr(r.G)} | ${pct(r.G ? r.c / r.G : null)} | ${r.gap < 0 ? 'thiếu ' + tr(-r.gap) : 'vượt ' + tr(r.gap)}`); });
    out.push(`Toàn khu vực: ${tr(T.day)} | ${tr(T.need)} | ${pct(T.need ? T.day / T.need : null)} | ${tr(T.c)} | ${tr(T.G)} | ${pct(T.G ? T.c / T.G : null)}`);
    // 7 ngày gần nhất toàn khu vực
    const ks = []; for (let k = Math.max(1, d9 - 6); k <= d9; k++) ks.push(`${k}/${M}: ${tr(SH.reduce((t, s) => t + dl(s, k), 0))}`);
    out.push(`DT toàn khu vực các ngày gần nhất: ${ks.join('; ')}`);
    const W = warnings(B, SH, upAt && upAt < '21:00' ? d9 - 1 : d9);
    if (W.length) out.push('Cảnh báo: ' + W.map((w) => `${name(w.s)}: ${w.it.map((x) => x.t).join(', ')}`).join(' · '));
  }
  // 2. hủy thủy hải sản, bán trứng (file nhập xuất Fresh)
  const L = D.loss && D.loss.daily && D.loss.y === Y && D.loss.m === M ? D.loss : null;
  if (L) {
    let ld = 0; for (const s in L.daily) for (const k in L.daily[s]) ld = Math.max(ld, +k);
    const sm = (s, f, a, b) => { let n = 0, h = 0, x = 0; for (let k = a; k <= b; k++) { const o = (L.daily[s] || {})[k]; if (o) for (const c in o) if (f(c)) { n += o[c][0] || 0; h += o[c][1] || 0; x += o[c][2] || 0; } } return { n, h, x }; };
    out.push('', `## Hủy thủy hải sản (ngưỡng nhắc > 5%) – ngày ${ld}/${M} | lũy kế từ ngày 1`);
    SH.map((s) => ({ s, a: sm(s, THS, ld, ld), m: sm(s, THS, 1, ld) })).filter((r) => r.a.n || r.m.n).sort((p, q) => (q.a.n ? q.a.h / q.a.n : 0) - (p.a.n ? p.a.h / p.a.n : 0))
      .forEach((r) => out.push(`${shopLbl(r.s)}: nhập ${f1.format(r.a.n)}, hủy ${f1.format(r.a.h)} = ${pct(r.a.n ? r.a.h / r.a.n : null)} | tháng ${pct(r.m.n ? r.m.h / r.m.n : null)}`));
    if (L.hasX) {
      const ER = SH.map((s) => { let st = 0; for (let k = ld; k >= 1; k--) { const e = sm(s, EGG, k, k); if (e.n > 0 && e.x / e.n < 1) st++; else break; } return { s, a: sm(s, EGG, ld, ld), m: sm(s, EGG, 1, ld), st }; }).filter((r) => r.a.n || r.m.n)
        .sort((p, q) => (p.a.n ? p.a.x / p.a.n : 9) - (q.a.n ? q.a.x / q.a.n : 9));
      if (ER.length) out.push('', `## Bán trứng (bán / nhập, cần ≥ 100%; 3 ngày liền dưới 100% thì bị nhắc) – ngày ${ld}/${M} | lũy kế tháng | số ngày liền dưới 100%`);
      ER.forEach((r) => out.push(`${shopLbl(r.s)}: nhập ${f1.format(r.a.n)}, bán ${f1.format(r.a.x)} = ${pct(r.a.n ? r.a.x / r.a.n : null)} | tháng ${pct(r.m.n ? r.m.x / r.m.n : null)} | ${r.st} ngày`));
    }
    // Fresh theo nhóm hàng cả tháng: hủy / nhập, bán / nhập
    if (L.rows) {
      const cats = {};
      for (const s in L.rows) for (const c in L.rows[s]) { const v = L.rows[s][c], o = cats[c] || (cats[c] = [0, 0, 0]); o[0] += v[0] || 0; o[1] += v[1] || 0; o[2] += (v[3] || 0) + (v[4] || 0); }
      out.push('', `## Hàng Fresh toàn khu vực từ ngày 1 đến ${L.days}/${M} theo nhóm (nhập | hủy/nhập | bán/nhập)`);
      Object.entries(cats).sort((a, b) => b[1][0] - a[1][0]).slice(0, 25).forEach(([c, v]) => out.push(`${c}: ${f1.format(v[0])} | ${pct(v[0] ? v[1] / v[0] : null)} | ${L.hasX ? pct(v[0] ? v[2] / v[0] : null) : '—'}`));
    }
  }
  // 3. thi đua sản phẩm đang diễn ra
  const t = vnNow(), today = t.y * 1e4 + t.m * 100 + t.d;
  const pcs = (D.pcs || []).filter((c) => c && c.y === Y && c.m === M && today <= c.y * 1e4 + c.m * 100 + c.d2);
  if (pcs.length && L) {
    out.push('', '## Thi đua sản phẩm đang diễn ra');
    for (const c of pcs) {
      const last = Math.min(c.d2, L.days || 0), bt = c.ty === 'bt';
      const R = SH.map((s) => { let n = 0, x = 0; for (let d = c.d1; d <= last; d++) { const o = L.pcd && L.pcd[d] && L.pcd[d][s]; if (o) (c.codes || []).forEach((q) => { const v = o[q]; if (v) { n += v[0]; x += v[1]; } }); } if (bt) { n = 0; const b = ((c.tb || {}).s || {})[s] || {}; (c.codes || []).forEach((q) => { n += Math.max(0, +b[q] || 0); }); } return { s, n, x, r: n > 0 ? x / n : null }; }).filter((r) => r.r != null).sort((a, b) => b.r - a.r);
      out.push(`"${c.nm}" ${c.d1}/${M}–${c.d2}/${M}, chấm ${bt ? 'bán / tồn đầu kỳ' : 'bán / nhập'}, mục tiêu ${pct(c.tg)}${c.pz ? ', giải: ' + c.pz : ''}${last >= c.d1 ? `, số đến ${last}/${M}` : ', chưa bắt đầu'}:`);
      R.forEach((r, i) => out.push(`  ${i + 1}. ${name(r.s)}: ${pct(r.r)}${r.r >= c.tg ? ' (đạt)' : ''}`));
    }
  }
  // 4. tồn kho
  const S = D.stock;
  if (S && S.sh) {
    const M2 = S.M || [], CN = (c) => (S.cats || [])[c] || 'Khác', ok = (c) => { const k = nk(CN(c)); return !STOCK_EX.some((e) => k.startsWith(e)); };
    out.push('', `## Tồn kho (file lúc ${new Date(S.at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}) – top 5 sản phẩm tồn cao mỗi siêu thị (SL tồn), số mã hết hàng`);
    for (const s of SH) {
      const H = ((S.L || {})[s] || {}).h || {}, a = [];
      for (const c in H) if (ok(c)) H[c].forEach(([m, q]) => a.push({ m, q, c }));
      a.sort((x, y) => y.q - x.q);
      const sh = S.sh[s]; if (!sh && !a.length) continue;
      out.push(`${name(s)}: ${a.slice(0, 5).map((x) => `${(M2[x.m] || [])[1] || (M2[x.m] || [])[0]} ${f1.format(x.q)}`).join('; ') || '—'}${sh ? ` | hết hàng ${sh.oos || 0}/${sh.k || 0} mã` : ''}`);
    }
  }
  return out.join('\n');
}

const RULES = `Bạn là trợ lý số liệu của nhóm LINE khu vực QLTP Luân (chuỗi siêu thị Bách Hóa Xanh). Người hỏi là quản lý siêu thị và quản lý khu vực.
Quy tắc:
- Trả lời bằng tiếng Việt, ngắn gọn, đi thẳng vào câu hỏi (thường dưới 120 chữ, tối đa khoảng 15 dòng).
- Chỉ dùng số liệu trong phần SỐ LIỆU DASHBOARD bên dưới. Không có số liệu thì nói rõ là dashboard chưa có, tuyệt đối không bịa số.
- Ghi rõ số liệu của ngày nào. Tiền ghi dạng "123,4 tr".
- Tin nhắn LINE không hiển thị markdown: không dùng **, #, bảng; muốn liệt kê thì dùng dòng bắt đầu bằng "• " hoặc số thứ tự.
- Được góp ý ngắn cách đẩy doanh số, giảm hủy khi người hỏi cần, giọng thân thiện, tích cực, không chê trách cá nhân.
- Câu hỏi không liên quan công việc thì trả lời ngắn, lịch sự.`;

// Giới hạn số câu mỗi người mỗi ngày (lưu ở Blob line/ask.json)
export async function askQuota(uid) {
  const lim = Math.max(1, +(process.env.LINE_ASK_LIMIT || 20)), t = vnNow(), day = `${t.y}-${t.m}-${t.d}`;
  let q = null; try { q = await readJSON('line/ask.json'); } catch { }
  if (!q || q.day !== day) q = { day, u: {} };
  const k = uid || 'x', n = (q.u[k] || 0) + 1;
  if (n > lim) return { ok: false, lim };
  q.u[k] = n; try { await writeJSON('line/ask.json', q); } catch (e) { console.error('ask quota', e); }
  return { ok: true, n, lim };
}

export async function askClaude(question, data, meta, who = '') {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return 'Bot chưa được kết nối Claude (thiếu ANTHROPIC_API_KEY trên Vercel).';
  const ctx = data ? buildContext(data, meta) : 'Dashboard chưa có số liệu.';
  const t = vnNow();
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 45000);
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ac.signal,
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5', max_tokens: 700,
        system: [{ type: 'text', text: RULES }, { type: 'text', text: `Bây giờ là ${t.hm} ngày ${t.d}/${t.m}/${t.y} (giờ Việt Nam).\n\nSỐ LIỆU DASHBOARD:\n${ctx}`, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: `${who ? who + ' hỏi: ' : ''}${question}` }],
      }),
    });
    if (!r.ok) { console.error('Claude API', r.status, await r.text().catch(() => '')); return r.status === 429 || r.status === 529 ? 'Claude đang bận, bạn hỏi lại sau ít phút nhé.' : 'Bot chưa trả lời được (lỗi kết nối Claude). Quản trị xem log trên Vercel.'; }
    const j = await r.json();
    const txt = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
    return (txt || 'Bot chưa có câu trả lời.').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '').slice(0, 4900);
  } catch (e) { console.error('Claude', e); return 'Bot trả lời quá lâu, bạn hỏi lại giúp nhé.'; } finally { clearTimeout(timer); }
}
