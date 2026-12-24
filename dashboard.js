// แดชบอร์ดการขาย + เมนูรวมแท็บรายงาน (ต้องโหลดหลัง app.js)
(function () {
  const REPORTS = ['report1','report2','report3','release','custlist','summary','salesnow','sales','salesum'];
  const $ = id => document.getElementById(id);
  let ym = formatDateInput(new Date()).slice(0, 7);

  let fc = null, fcError = '';
  let sel = null;          // ตัวกรองที่คลิกเลือก {d, type: sc|team|model|src, v}
  let pops = [], sels = []; // ข้อมูลของตัวเลข/จุดที่คลิกได้ สร้างใหม่ทุกครั้งที่วาด
  const SRC = [['เพจบริษัท','company'],['เพจส่วนตัว','own'],['Lead TIS',null],['อื่นๆ','other']];
  let fcLoading = null;
  // ใช้คำขอเดิมถ้ากำลังโหลดอยู่ หน้าจะได้ไม่ถูกวาดซ้ำระหว่างแคปภาพ
  function loadForecast() {
    fcLoading = fcLoading || fetchForecast().finally(() => { fcLoading = null; });
    return fcLoading;
  }
  // ก่อนแคปรูปส่ง LINE ต้องล้างตัวกรอง ไม่ให้รูปติดสีจาง
  window.dashForecastReady = async () => { sel = null; closePop(); await loadForecast(); render(); if (fcError) throw new Error('ดึงชีทคาดจองไม่ได้: ' + fcError); };
  async function fetchForecast() {
    try {
      const res = await callGS({ action: 'getForecast' });
      fc = res.data || null;
      fcError = fc ? '' : (res.message || 'Apps Script ยังไม่ได้ Deploy เวอร์ชันใหม่');
    } catch (e) { fc = null; fcError = e.message; }
    if ($('page-dashboard').classList.contains('active')) render();
  }

  window.toggleRepMenu = () => $('repMenu').classList.toggle('open');
  const baseSwitch = switchTab;
  switchTab = function (tab) {
    baseSwitch(tab);
    $('repMenu').classList.remove('open');
    const isRep = REPORTS.includes(tab);
    $('tab-reports').classList.toggle('active', isRep);
    $('tab-reports').textContent = (isRep ? $('tab-' + tab).textContent : '📊 รายงาน') + ' ▾';
    if (tab === 'dashboard') { render(); loadForecast(); }
    else { sel = null; closePop(); $('dbChip')?.remove(); $('dbTip')?.remove(); }
  };
  const baseLoad = loadBookings;
  loadBookings = async function () {
    await baseLoad();
    if ($('page-dashboard').classList.contains('active')) { render(); loadForecast(); }
  };
  // แดชบอร์ดเป็นหน้าแรก: วาดซ้ำเมื่อโหลดครบ (ข้อมูลตั้งค่าอาจมาหลังข้อมูลจอง)
  const baseAll = loadAll;
  loadAll = async function () {
    await baseAll();
    if ($('page-dashboard').classList.contains('active')) render();
  };
  window.setDashMonth = v => { if (v) { ym = v; sel = null; closePop(); render(); } };

  const KEYS = [['ebk','คาดจอง'],['nw','จองใหม่','(จองในเดือน)'],['sum','รวมยอดจอง'],['ers','คาดปล่อย'],['rs','ปล่อยแล้ว','(ในเดือน)'],['cl','ถอนจอง']];
  // ไอคอนกล่องสรุป กำหนดสี/ขนาดใน SVG เลย รูปที่ส่ง LINE จะได้ไม่เพี้ยน
  const ICONS = {
    ebk: ['#8a5a00', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'],
    nw: ['#0f6e56', '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M12 11v6M9 14h6"/>'],
    sum: ['#1c3766', '<path d="M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>'],
    ers: ['#a34a0c', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
    rs: ['#1f7a33', '<path d="M3 16v-4l2-5h14l2 5v4zM3 12h18M6 16v3M18 16v3M7 14h1M16 14h1"/>'],
    cl: ['#b42318', '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>'],
  };
  const icon = k => `<i class="db-ico ${k}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${ICONS[k][0]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k][1]}</svg></i>`;

  const fcReady = () => !!fc && !!fc.pup[0] && 'other' in fc.pup[0] && fc.period.includes(thMonthYear(ym));

  const modelOf = r => _salesModel1(r) || 'อื่นๆ';
  const srcOf = r => SRC.slice(0, 3).some(x => x[0] === r['ที่มาลูกค้า']) ? r['ที่มาลูกค้า'] : 'อื่นๆ';
  const isMux = r => String(_salesModel1(r) || r['รุ่นรถ'] || '').toUpperCase().includes('MU-X');
  const carName = r => r['ชื่อรุ่นรถ'] || r['รายละเอียดรถ'] || r['รุ่นรถ'] || '';
  const day = v => v ? fmtDate(v) : '';

  function statsFor(dept, sc) {
    const name = sc['ที่ปรึกษาการขาย'];
    const own = r => { const m = _salesModel1(r); return !m || !_salesOtherDept(dept, m); };
    const mine = allBookings.filter(r => r['ที่ปรึกษาการขาย'] === name && own(r));
    const inMonth = d => !!d && !!parseThDate(d) && dateMatchMonth(d, ym);
    const monthStart = new Date(ym + '-01T00:00:00').getTime();
    // คาดจอง/คาดปล่อย จากชีท (มีเฉพาะรถเล็ก) ไม่มีข้อมูล = null
    const found = dept.suffix === 'Small' && fcReady()
      ? [...fc.pup, ...fc.mux].filter(x => _ssKey(x.name) === _ssKey(name)) : [];
    return {
      name, team: sc['ทีม'] || '(ไม่ระบุ)', found,
      carry: mine.filter(r => { const t = parseThDate(r['วันที่จอง']); return t && t < monthStart && (isBK(r['สถานะ']) || isERS(r['สถานะ'])); }),
      nw: mine.filter(r => inMonth(r['วันที่จอง']) && !isCL(r['สถานะ']) && !isEBK(r['สถานะ']) && !isPS(r['สถานะ'])),
      rs: mine.filter(r => inMonth(r['วันที่ปล่อย'])),
      cl: mine.filter(r => isCL(r['สถานะ']) && inMonth(r['วันที่ยกเลิกจอง'])),
    };
  }

  // ตัวกรองรุ่น/แหล่งที่มา กรองรายคัน ส่วน SC/ทีม กรองรายคน
  const recOk = (f, r) => !f || (f.type === 'model' ? modelOf(r) === f.v : f.type === 'src' ? srcOf(r) === f.v : true);
  const personOk = (f, p) => !f || (f.type === 'sc' ? p.name === f.v : f.type === 'team' ? p.team === f.v : true);

  function values(p, f) {
    const pick = k => p[k].filter(r => recOk(f, r));
    const v = { list: { carry: pick('carry'), nw: pick('nw'), rs: pick('rs'), cl: pick('cl') } };
    v.list.sum = [...v.list.carry, ...v.list.nw];
    ['carry', 'nw', 'sum', 'rs', 'cl'].forEach(k => v[k] = v.list[k].length);
    const sheet = k => p.found.length ? p.found.reduce((a, x) => a + x[k], 0) : null;
    const key = f && f.type === 'src' ? (SRC.find(x => x[0] === f.v) || [])[1] : null;
    v.ebk = !f || f.type === 'sc' || f.type === 'team' ? sheet('ebk') : key ? sheet(key) : null;
    v.ers = f && (f.type === 'model' || f.type === 'src') ? null : sheet('ers');
    return v;
  }
  function total(list) {
    const t = Object.fromEntries([...KEYS, ['carry']].map(([k]) =>
      [k, list.length && list.every(p => p[k] === null) ? null : list.reduce((a, p) => a + (p[k] || 0), 0)]));
    t.list = Object.fromEntries(['carry', 'nw', 'sum', 'rs', 'cl'].map(k => [k, list.flatMap(p => p.list[k])]));
    return t;
  }

  // ตัวเลขที่มีรายการรายคัน = คลิกดู popup ได้
  function num(n, k, list, title) {
    if (!n || !list) return n ?? '—';
    pops.push({ k, list, title });
    return `<a class="db-num" data-pop="${pops.length - 1}">${n}</a>`;
  }
  function pickable(d, type, v, rel) {
    sels.push({ d, type, v, rel });
    return `data-sel="${sels.length - 1}"`;
  }
  const cells = (v, who) => KEYS.map(([k, l]) =>
    `<td class="${k}${v[k] ? '' : ' z'}">${num(v[k], k, v.list[k], `${l} · ${who}`)}</td>`).join('');

  function sourceHtml(dept, people, f) {
    const d = dept.suffix, small = d === 'Small', useFc = small && fcReady();
    const chosen = people.filter(p => personOk(f, p));
    const rf = f && f.type === 'model' ? f : null;
    const all = k => chosen.flatMap(p => p[k]).filter(r => recOk(rf, r));
    const carry = all('carry'), nw = all('nw');
    const byPerson = f && (f.type === 'sc' || f.type === 'team');
    const cards = (title, c, n, sheet) => `<h4>แหล่งที่มา${title}</h4><div class="db-scroll"><table class="db-table db-srct"><thead><tr><th rowspan="2">ที่มา</th><th rowspan="2" class="ey">คาดจอง</th><th colspan="2" class="bk">รวมยอดจอง</th></tr><tr><th class="bk">จองยกมา</th><th class="bk">จองใหม่ <small>(ในเดือน)</small></th></tr></thead><tbody>` + SRC.map(([s, key], i) => {
      const ebk = key && sheet ? sheet.reduce((a, x) => a + x[key], 0) : '—';
      const cl = c.filter(r => srcOf(r) === s), nl = n.filter(r => srcOf(r) === s);
      const dim = f && f.type === 'src' && f.v !== s ? ' db-dim' : '';
      const td = (cls, val, html) => `<td class="${cls}${val && val !== '—' ? '' : ' z'}">${html}</td>`;
      return `<tr class="s${i}${dim}"><td class="db-pick" ${pickable(d, 'src', s)}>${s}</td>`
        + td('ey', ebk, ebk)
        + td('bk', cl.length, num(cl.length, 'carry', cl, `จองยกมา${title} · ${s}`))
        + td('bk', nl.length, num(nl.length, 'nw', nl, `จองใหม่${title} · ${s}`)) + '</tr>';
    }).join('') + '</tbody></table></div>';

    if (!small) return cards('', carry, nw, null);
    // คาดจองจากชีท: เลือก SC/ทีม = เฉพาะคนนั้น, เลือกรุ่น = ชีทไม่ได้แยกรุ่น จึงไม่แสดง
    const sheet = k => !useFc || rf ? null : byPerson ? fc[k].filter(x => chosen.some(p => _ssKey(p.name) === _ssKey(x.name))) : fc[k];
    const note = useFc ? `คาดจอง: ${escHtml(fc.period.replace('ช่วงระหว่างวันที่', '').trim())}`
      : fcError ? `ดึงชีทไม่ได้: ${escHtml(fcError)}` : 'คาดจอง: รอข้อมูลของเดือนนี้';
    return cards(' P-UP', carry.filter(r => !isMux(r)), nw.filter(r => !isMux(r)), sheet('pup')) +
      cards(' MU-X', carry.filter(isMux), nw.filter(isMux), sheet('mux')) +
      `<p class="db-note">${note}</p>`;
  }

  function deptHtml(dept, people) {
    const d = dept.suffix;
    const f = sel && sel.d === d ? sel : null;
    const byPerson = f && (f.type === 'sc' || f.type === 'team');
    // ตาราง: เลือก SC/ทีม คนอื่นคงตัวเลขไว้แต่จาง, เลือกรุ่น/ที่มา ทุกคนเหลือเฉพาะคันที่ตรง
    const rowF = byPerson ? null : f;
    const vals = new Map(people.map(p => [p, values(p, rowF)]));
    const chosen = people.filter(p => personOk(f, p));
    const t = total(chosen.map(p => byPerson ? values(p, f) : vals.get(p)));
    const teams = {};
    people.forEach(p => (teams[p.team] = teams[p.team] || []).push(p));
    const dimIf = x => x ? ' db-dim' : '';
    const empty = v => rowF && !v.sum && !v.rs && !v.cl;
    const rows = Object.entries(teams).map(([team, m]) => {
      const tv = total(m.map(p => vals.get(p))), label = teamLabel(dept.name, team);
      const teamDim = byPerson ? !(f.type === 'team' && f.v === team) : empty(tv);
      return `<tbody><tr class="tm${dimIf(teamDim)}"><td class="db-pick" ${pickable(d, 'team', team)}>${escHtml(label)}</td>${cells(tv, label)}</tr>` +
        m.map(p => `<tr class="${dimIf(byPerson ? !personOk(f, p) : empty(vals.get(p))).trim()}"><td class="db-pick" ${pickable(d, 'sc', p.name)}>${escHtml(p.name)}</td>${cells(vals.get(p), p.name)}</tr>`).join('') + '</tbody>';
    }).join('');

    // กราฟรุ่น ซ้าย = จอง (ยกมา + ใหม่) ขวา = ปล่อยในเดือน เรียงรุ่นตรงกันสองฝั่ง
    const count = list => list.reduce((o, r) => { const m = modelOf(r); o[m] = (o[m] || 0) + 1; return o; }, {});
    const booked = p => [...p.carry, ...p.nw], released = p => p.rs;
    const fullBk = count(people.flatMap(booked)), fullRs = count(people.flatMap(released));
    const models = [...new Set([...Object.keys(fullBk), ...Object.keys(fullRs)])]
      .sort((a, b) => (fullBk[b] || 0) - (fullBk[a] || 0) || (fullRs[b] || 0) - (fullRs[a] || 0));
    const max = Math.max(1, ...Object.values(fullBk), ...Object.values(fullRs));
    const chart = (title, pick, rel) => {
      const shown = count(chosen.flatMap(pick).filter(r => f && f.type === 'src' ? recOk(f, r) : true));
      const sum = models.reduce((a, m) => a + (f && f.type === 'model' && f.v !== m ? 0 : shown[m] || 0), 0);
      const bars = models.map(m => {
        const n = shown[m] || 0;
        const dim = !n || (f && f.type === 'model' && f.v !== m);
        return `<div class="db-bar db-pick${dimIf(dim)}" ${pickable(d, 'model', m, rel)}><span>${escHtml(m)}</span><i><b style="width:${n / max * 100}%"></b></i><em>${n}</em></div>`;
      }).join('');
      return `<div class="${rel ? 'db-rel' : 'db-bk'}"><h4>${title} (${sum} คัน)</h4>${bars || '<div class="empty">ไม่มีข้อมูล</div>'}</div>`;
    };
    const charts = `<div class="db-charts">${chart('ยอดจองแยกตามรุ่น', booked, false)}${chart('ยอดปล่อยแยกตามรุ่น', released, true)}</div>`;

    const kpi = (k, val) => num(val, k, t.list[k], `${(KEYS.find(x => x[0] === k) || [k, 'จองยกมา'])[1]} · ${dept.name}`);
    return `<section class="card db-dept ${d}${sel && sel.d !== d ? ' db-dim' : ''}"><h3>${dept.name}</h3>
      <div class="db-kpis">${KEYS.map(([k, l, small]) => `<div class="${k}">${icon(k)}<em class="db-kv"><strong>${kpi(k, t[k])}</strong><span>${l}${small ? ` <small>${small}</small>` : ''}</span>${k === 'sum' ? `<small class="db-sub">(ยกมา <b>${kpi('carry', t.carry)}</b> + จองใหม่ <b>${kpi('nw', t.nw)}</b>)</small>` : ''}</em></div>`).join('')}</div>
      <div class="db-scroll"><table class="db-table"><thead><tr><th>ทีม / SC</th>${KEYS.map(k => `<th>${k[1]}</th>`).join('')}</tr></thead>${rows || ''}</table></div>
      ${charts}${sourceHtml(dept, people, f)}</section>`;
  }

  const table = (heads, rows) => `<div class="db-scroll"><table class="db-list"><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${escHtml(c || '—')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const newest = (list, key) => [...list].sort((a, b) => (parseThDate(b[key]) || 0) - (parseThDate(a[key]) || 0));

  function closePop() { $('dbPop')?.remove(); }
  function openPop({ k, list, title }) {
    closePop();
    const html = k === 'rs'
      ? table(['วันที่ปล่อย','ลูกค้า','รุ่นรถ','เลขเครื่อง','ไฟแนนซ์','วันที่จอง','SC'], newest(list, 'วันที่ปล่อย').map(r =>
          [day(r['วันที่ปล่อย']), r['ชื่อลูกค้า'], carName(r), r['เลขเครื่อง'], r['ไฟแนนซ์'], day(r['วันที่จอง']), r['ที่ปรึกษาการขาย']]))
      : table(['วันที่จอง','ลูกค้า','ชื่อรุ่นรถ','แหล่งที่มา','ไฟแนนซ์','SC'], newest(list, 'วันที่จอง').map(r =>
          [day(r['วันที่จอง']), r['ชื่อลูกค้า'], carName(r), r['ที่มาลูกค้า'], r['ไฟแนนซ์'], r['ที่ปรึกษาการขาย']]));
    const el = document.createElement('div');
    el.id = 'dbPop';
    el.innerHTML = `<div class="db-modal"><header><b>${escHtml(title)} (${list.length} คัน)</b><button type="button" aria-label="ปิด">✕</button></header>${html}</div>`;
    el.onclick = e => { if (e.target === el || e.target.closest('button')) closePop(); };
    document.body.appendChild(el);
  }

  // tooltip ลอยตามเมาส์ บอกรายละเอียดของ SC / ทีม / รุ่น / ที่มา ที่ชี้อยู่
  let groupsNow = [];
  const titleOf = (x, dept, people) => x.type === 'sc' ? `SC: ${x.v} · ${teamLabel(dept.name, (people.find(p => p.name === x.v) || {}).team)}`
    : x.type === 'team' ? teamLabel(dept.name, x.v)
    : `${x.type === 'model' ? 'รุ่น' : 'ที่มา'}: ${x.v} · ${dept.name}`;
  const hideTip = () => $('dbTip')?.remove();
  function showTip(e) {
    const target = e.target.closest('[data-sel]');
    const x = target && !e.target.closest('[data-pop]') && sels[target.dataset.sel];
    const g = x && groupsNow.find(y => y[0].suffix === x.d);
    if (!g) return hideTip();
    const [dept, people] = g;
    // ถ้ากรองอยู่ในฝ่ายเดียวกัน tooltip นับตามตัวกรองนั้นด้วย
    const filters = sel && sel.d === x.d ? [sel, x] : [x];
    const chosen = people.filter(p => filters.every(f => personOk(f, p)));
    const ok = r => filters.every(f => recOk(f, r));
    const teamOf = Object.fromEntries(people.map(p => [p.name, p.team]));
    const dateKey = x.rel ? 'วันที่ปล่อย' : 'วันที่จอง';
    const booked = chosen.flatMap(p => [...p.carry, ...p.nw]).filter(ok);
    const released = chosen.flatMap(p => p.rs).filter(ok);
    const list = newest(x.rel ? released : booked, dateKey);
    const el = $('dbTip') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'dbTip' }));
    el.innerHTML = `<header><b>${escHtml(titleOf(x, dept, people))}</b><br>รวมยอดจอง ${booked.length} คัน · ปล่อยในเดือน ${released.length} คัน</header>`
      + (list.length ? table([dateKey,'ชื่อรุ่นรถ','SC / ทีม'], list.slice(0, 8).map(r => [day(r[dateKey]), carName(r), `${r['ที่ปรึกษาการขาย']} / ${teamOf[r['ที่ปรึกษาการขาย']]}`])) : '')
      + (list.length > 8 ? `<p>และอีก ${list.length - 8} คัน</p>` : '');
    // วางข้างเมาส์ ไม่ให้ล้นขอบจอ
    const w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = Math.max(8, e.clientX + 14 + w > innerWidth ? e.clientX - w - 14 : e.clientX + 14) + 'px';
    el.style.top = Math.max(8, e.clientY + 14 + h > innerHeight ? e.clientY - h - 14 : e.clientY + 14) + 'px';
  }

  // ป้ายเล็กบอกว่ากรองอะไรอยู่ กดเพื่อยกเลิก
  function renderChip(groups) {
    groupsNow = groups;
    $('dbChip')?.remove(); hideTip();
    const g = sel && groups.find(y => y[0].suffix === sel.d);
    if (!g || !$('page-dashboard').classList.contains('active')) return;
    const el = Object.assign(document.createElement('button'), { id: 'dbChip', type: 'button', textContent: `${titleOf(sel, ...g)}  ✕` });
    el.onclick = () => { sel = null; render(); };
    document.body.appendChild(el);
  }

  $('dbBody').addEventListener('click', e => {
    const p = e.target.closest('[data-pop]');
    if (p) { hideTip(); return openPop(pops[p.dataset.pop]); }
    const s = e.target.closest('[data-sel]');
    if (!s) return;
    const i = s.dataset.sel, next = sels[i];
    const off = sel && sel.d === next.d && sel.type === next.type && sel.v === next.v;
    sel = off ? null : next;
    render();
    // แตะบนมือถือหรือคลิก: โชว์ tooltip ของสิ่งที่เลือกตรงจุดนั้น
    const again = document.querySelector(`#dbBody [data-sel="${i}"]`);
    if (!off && again) showTip({ target: again, clientX: e.clientX, clientY: e.clientY });
  });
  $('dbBody').addEventListener('mousemove', showTip);
  $('dbBody').addEventListener('mouseleave', hideTip);
  addEventListener('scroll', hideTip, true);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    hideTip();
    if ($('dbPop')) closePop(); else if (sel) { sel = null; render(); }
  });

  function render() {
    const body = $('dbBody');
    pops = []; sels = [];
    $('dbMonth').value = ym;
    $('dbPeriod').textContent = `ประจำเดือน ${thMonthYear(ym)}`;
    $('dbAsOf').textContent = `ข้อมูล ณ วันที่ ${thDateFull(new Date())}`;
    if (!allBookings.length || !meta.sc.length) { body.innerHTML = '<div class="empty">กำลังโหลดข้อมูล หรือยังไม่มีข้อมูล</div>'; return; }
    const groups = SALES_DEPTS.map(d => [d, meta.sc.filter(s => (s['ฝ่าย'] || '').includes(d.key))
      .sort((a, b) => (a['ทีม'] || '').localeCompare(b['ทีม'] || '', 'th') || parseInt(a['ลำดับ'] || 99) - parseInt(b['ลำดับ'] || 99))
      .map(s => statsFor(d, s))]);
    const all = { rs: groups.flatMap(g => g[1]).reduce((a, p) => a + p.rs.length, 0) };
    const label = thMonth(ym);
    const tg = allTargets.find(x => x['เดือน'] === label);
    const goal = tg ? parseInt(tg['เป้าการจำหน่าย']) || 0 : 0;
    const pct = goal ? Math.round(all.rs / goal * 100) : 0;
    body.innerHTML = `<div class="card db-goal"><div><span>ปล่อยแล้วรวมสองฝ่าย</span><strong>${all.rs}${goal ? ' / ' + goal : ''} คัน</strong></div>
      ${goal ? `<i><b style="width:${Math.min(pct, 100)}%"></b></i><div><span>${pct}% ของเป้า</span><strong>${all.rs >= goal ? 'ถึงเป้าแล้ว' : 'ขาดอีก ' + (goal - all.rs) + ' คัน'}</strong></div>` : '<span>ยังไม่ได้ตั้งเป้าของเดือนนี้</span>'}</div>
      <div class="db-grid">${groups.map(g => deptHtml(...g)).join('')}</div>
      <p class="db-note">รวมยอดจอง = ยกมา + จองใหม่ · คาดจองและคาดปล่อยมาจากชีทที่แชร์ · คลิกตัวเลขเพื่อดูรายชื่อ คลิกชื่อ SC ทีม รุ่น หรือที่มาเพื่อกรอง</p>`;
    renderChip(groups);
  }
})();
