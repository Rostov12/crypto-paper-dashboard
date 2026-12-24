// 加密模擬單面板 — 純前端讀 data.json
const DIRECTION_LABEL = { short: '做空', long: '做多', bullish: '偏多', bearish: '偏空' };
const STATUS_LABEL = {
  pending: '等待進場', open: '持倉中', filled: '持倉中',
  stopped: '停損', closed_tp: '達成目標',
  expired: '過期作廢', rejected: '未採用',
  tp1: '達目標1', tp2: '達目標2', tp3: '達目標3',
};
const dirZh = d => DIRECTION_LABEL[(d || '').toLowerCase()] || d || '—';
const statusZh = s => STATUS_LABEL[(s || '').toLowerCase()] || s || '—';
const $ = s => document.querySelector(s);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const badge = (cls, text) => { const b = el('span', 'badge ' + cls, text); return b; };
const fmtNum = (v, d = 4) => (v == null || Number.isNaN(+v)) ? '—' : (+v).toLocaleString(undefined, { maximumFractionDigits: d });
const fmtR = v => (v == null) ? '—' : (v >= 0 ? '+' : '') + v.toFixed(2) + 'R';

function setTab(name) {
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('active', s.id === 'tab-' + name));
}
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));

function renderOpen(data) {
  const rows = (data.positions || []).filter(p => p.status === 'pending' || p.status === 'open');
  const host = $('#open-table');
  host.innerHTML = '';
  if (!rows.length) { host.append(el('p', 'rationale', '目前沒有進行中的模擬單。')); return; }
  const t = el('table');
  t.innerHTML = '<thead><tr><th>單號</th><th>幣／方向</th><th>進場區</th><th class="num">停損</th><th>目標</th><th>狀態</th></tr></thead>';
  const tb = el('tbody');
  for (const p of rows) {
    const tr = el('tr');
    const tdId = el('td'); tdId.append(badge('b-' + p.engine, p.engine), ' ', document.createTextNode(p.id)); tr.append(tdId);
    const tdSym = el('td'); tdSym.append(p.symbol, ' ', badge('b-' + p.direction, dirZh(p.direction))); tr.append(tdSym);
    tr.append(el('td', null, (p.entry_zone || []).map(x => fmtNum(x, 5)).join('–')));
    tr.append(el('td', 'num', fmtNum(p.stop, 5)));
    tr.append(el('td', null, (p.targets || []).map(x => fmtNum(x, 5)).join(' / ')));
    tr.append(el('td', null, '').appendChild(badge('b-' + p.status, statusZh(p.status))).parentNode);
    tb.append(tr);
    if (p.rationale) {
      const r = el('tr'); const c = el('td', 'rationale'); c.colSpan = 6; c.textContent = p.rationale; r.append(c); tb.append(r);
    }
  }
  t.append(tb); host.append(t);
}

const EXIT_LABEL = { stop: '停損', TP1: '達目標1', TP2: '達目標2', TP3: '達目標3' };

function renderDone(data) {
  const rows = (data.positions || []).filter(p => ['stopped', 'closed_tp', 'expired', 'rejected'].includes(p.status));
  const rWithR = rows.filter(p => p.actual_r != null);
  $('#stat-wr').textContent = rWithR.length ? (rWithR.filter(p => p.actual_r > 0).length / rWithR.length * 100).toFixed(0) + '%' : '—';
  $('#stat-avgr').textContent = rWithR.length ? (rWithR.reduce((a, p) => a + p.actual_r, 0) / rWithR.length).toFixed(2) + 'R' : '—';
  $('#stat-sumr').textContent = rWithR.length ? rWithR.reduce((a, p) => a + p.actual_r, 0).toFixed(2) + 'R' : '—';
  drawRChart(rWithR.slice().sort((a, b) => (a.closed_at || '').localeCompare(b.closed_at || '')));
  const host = $('#done-table');
  host.innerHTML = '';
  if (!rows.length) { host.append(el('p', 'rationale', '尚無已結束的模擬單。')); return; }
  const t = el('table');
  t.innerHTML = '<thead><tr><th>單號</th><th>幣／方向</th><th>進場區</th><th class="num">停損</th><th>目標</th><th>結果</th></tr></thead>';
  const tb = el('tbody');
  for (const p of rows) {
    const tr = el('tr');
    const tdId = el('td'); tdId.append(badge('b-' + p.engine, p.engine), ' ', document.createTextNode(p.id)); tr.append(tdId);
    const tdSym = el('td'); tdSym.append(p.symbol, ' ', badge('b-' + p.direction, dirZh(p.direction))); tr.append(tdSym);
    tr.append(el('td', null, (p.entry_zone || []).map(x => fmtNum(x, 5)).join('–')));
    tr.append(el('td', 'num', fmtNum(p.stop, 5)));
    tr.append(el('td', null, (p.targets || []).map(x => fmtNum(x, 5)).join(' / ')));
    const tdResult = el('td');
    tdResult.append(badge('b-' + p.status, statusZh(p.status)));
    if (p.actual_r != null) { tdResult.append(' ', el('span', 'num', fmtR(p.actual_r))); }
    tr.append(tdResult);
    tb.append(tr);
    // detail row — timeline + exit detail
    const parts = [];
    if (p.created_at) parts.push('建立 ' + p.created_at.slice(0, 16).replace('T', ' '));
    const fills = p.fills || [];
    const ent = fills.find(f => f.type === 'entry');
    if (ent) parts.push('實際進場 ' + ent.ts + ' @ ' + fmtNum(ent.price, 5));
    const exits = fills.filter(f => f.type !== 'entry');
    if (exits.length) {
      const last = exits[exits.length - 1];
      const lab = EXIT_LABEL[last.type] || last.type;
      parts.push('實際出場 ' + last.ts + ' @ ' + fmtNum(last.price, 5) + '（' + lab + '）');
      if (exits.length > 1) {
        const mid = exits.slice(0, -1).map(f => (EXIT_LABEL[f.type] || f.type) + ' ' + f.ts + '@' + fmtNum(f.price, 5)).join('、');
        parts.push('先前達陣：' + mid);
      }
    } else if (p.status === 'rejected') {
      parts.push('未採用（未進場）');
    } else if (p.status === 'expired') {
      parts.push('過期作廢（未觸發進場）');
    } else if (p.status === 'stopped' || p.status === 'closed_tp') {
      parts.push('（缺出場 fill 紀錄）');
    }
    const dr = el('tr'); const dc = el('td', 'rationale'); dc.colSpan = 6;
    dc.textContent = parts.join('　/　');
    dr.append(dc); tb.append(dr);
    if (p.rationale) {
      const r = el('tr'); const c = el('td', 'rationale'); c.colSpan = 6; c.textContent = '策略：' + p.rationale; r.append(c); tb.append(r);
    }
  }
  t.append(tb); host.append(t);
}

function drawRChart(rows) {
  const c = $('#rchart');
  if (!c || !c.getContext) return;
  const ctx = c.getContext('2d');
  const W = c.width, H = c.height;
  ctx.clearRect(0, 0, W, H);
  if (!rows.length) return;
  let cum = 0; const pts = [0];
  for (const p of rows) { cum += (p.actual_r || 0); pts.push(cum); }
  const mn = Math.min(...pts, 0); const mx = Math.max(...pts, 0);
  const pad = 10; const span = (mx - mn) || 1;
  ctx.strokeStyle = '#1f2634'; ctx.lineWidth = 1;
  // zero line
  const y0 = H - pad - ((0 - mn) / span) * (H - 2 * pad);
  ctx.beginPath(); ctx.moveTo(pad, y0); ctx.lineTo(W - pad, y0); ctx.stroke();
  ctx.strokeStyle = cum >= 0 ? '#4ade80' : '#f87171'; ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach((v, i) => {
    const x = pad + (i / Math.max(1, pts.length - 1)) * (W - 2 * pad);
    const y = H - pad - ((v - mn) / span) * (H - 2 * pad);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function renderCompare(data) {
  const host = $('#compare-pane'); host.innerHTML = '';
  const c = data.compare || {};
  if (!c.active) {
    host.append(el('p', 'rationale', '三天平行試跑已結束或尚未開始。'));
    return;
  }
  const d = el('div', 'card');
  d.append(el('h3', null, '當日數字'));
  const p = el('p'); p.innerHTML = `今日 claude 版新 setup：<b>${c.today_claude_count}</b>；agy 版：<b>${c.today_agy_count}</b>`;
  d.append(p);
  if (c.disagreements && c.disagreements.length) {
    d.append(el('h3', null, '方向分歧'));
    const ul = el('ul');
    for (const row of c.disagreements) ul.append(el('li', null, `${row.symbol}：claude = ${dirZh(row.claude)}，agy = ${dirZh(row.agy)}`));
    d.append(ul);
  }
  if (c.only_claude && c.only_claude.length) {
    d.append(el('p', null, '只 claude 出了：' + c.only_claude.join('、')));
  }
  if (c.only_agy && c.only_agy.length) {
    d.append(el('p', null, '只 agy 出了：' + c.only_agy.join('、')));
  }
  host.append(d);

  // Cumulative numbers side by side
  const stat = el('div', 'card');
  stat.append(el('h3', null, '累積（三天內）'));
  const wrap = el('div', 'stats');
  const mk = (label, v) => { const s = el('div', 'stat'); s.append(el('span', 'k', label), el('span', 'v', v)); return s; };
  wrap.append(mk('claude 勝率', c.claude.wr == null ? '—' : c.claude.wr.toFixed(0) + '%'));
  wrap.append(mk('claude 平均 R', c.claude.avg_r == null ? '—' : c.claude.avg_r.toFixed(2) + 'R'));
  wrap.append(mk('agy 勝率', c.agy.wr == null ? '—' : c.agy.wr.toFixed(0) + '%'));
  wrap.append(mk('agy 平均 R', c.agy.avg_r == null ? '—' : c.agy.avg_r.toFixed(2) + 'R'));
  stat.append(wrap);
  host.append(stat);
}

function renderLogs(data) {
  const host = $('#logs-pane'); host.innerHTML = '';
  const bias = data.latest_bias || {};
  if (bias.rows && bias.rows.length) {
    const b = el('div', 'card');
    b.append(el('h3', null, '最近一次日線偏向（' + (bias.ts || '—') + '）'));
    const t = el('table');
    t.innerHTML = '<thead><tr><th>幣</th><th>收盤</th><th>EMA 側</th><th>結構</th><th>位置</th></tr></thead>';
    const tb = el('tbody');
    for (const r of bias.rows) {
      const tr = el('tr');
      tr.append(el('td', null, r.sym));
      tr.append(el('td', 'num', fmtNum(r.last, 4)));
      tr.append(el('td', null, r.ema_side || '—'));
      tr.append(el('td', null, r.trend || '—'));
      tr.append(el('td', null, r.pos || '—'));
      tb.append(tr);
    }
    t.append(tb); b.append(t); host.append(b);
  }
  const events = data.recent_events || [];
  if (events.length) {
    host.append(el('h3', null, '最近事件'));
    for (const e of events.slice(-30).reverse()) {
      const d = el('div', 'log-item' + (e.kind === 'error' ? ' err' : ''));
      d.append(el('span', 'ts', e.ts + ' · ' + (e.engine || '—')), document.createElement('br'));
      d.append(document.createTextNode(e.text));
      host.append(d);
    }
  } else {
    host.append(el('p', 'rationale', '尚無記錄事件。'));
  }
}

function renderAlerts(data) {
  const banner = $('#alert-banner');
  if (!banner) return;
  const a = data.alerts || {};
  const recent = a.recent || [];
  const today = a.today_count || 0;
  if (!recent.length && !today) { banner.classList.add('hidden'); banner.innerHTML = ''; return; }
  banner.classList.remove('hidden');
  banner.innerHTML = '';
  const h = el('h4', null, today ? `⚠️ 今日 ${today} 筆掃盤/追蹤失敗` : `最近 ${recent.length} 筆失敗（今日 0）`);
  banner.append(h);
  const ul = el('ul');
  recent.slice(-5).reverse().forEach(x => {
    const li = el('li', null, `${x.ts} · ${x.engine} · ${x.kind} · ${x.msg}`);
    ul.append(li);
  });
  banner.append(ul);
}

async function load() {
  try {
    const r = await fetch('data.json?_=' + Date.now());
    const data = await r.json();
    $('#meta-updated').textContent = '最後更新：' + (data.generated_at || '—');
    $('#meta-engine').textContent = 'claude 最後掃盤：' + (data.last_run_claude || '—') + '　/　agy 最後掃盤：' + (data.last_run_agy || '—');
    renderAlerts(data);
    renderOpen(data);
    renderDone(data);
    renderCompare(data);
    renderLogs(data);
  } catch (e) {
    $('#meta-updated').textContent = '讀 data.json 失敗：' + e;
  }
}
load();
// Refresh every 5 min while page is open
setInterval(load, 5 * 60 * 1000);
