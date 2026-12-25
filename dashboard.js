// แดชบอร์ดการขาย + เมนูรวมแท็บรายงาน (ต้องโหลดหลัง app.js)
(function () {
  const REPORTS = ['report1','report2','report3','release','custlist','summary','salesnow','sales','salesum'];
  const $ = id => document.getElementById(id);
  let ym = formatDateInput(new Date()).slice(0, 7);

  let fc = null, fcError = '';
  let big = [], bigError = '', bigReady = false;   // คาดจอง/คาดปล่อยรถใหญ่ จากฟอร์ม
  let sel = null;          // ตัวกรองที่คลิกเลือก {d, type: sc|team|model|src, v}
  let pops = [], sels = []; // ข้อมูลของตัวเลข/จุดที่คลิกได้ สร้างใหม่ทุกครั้งที่วาด
  const SRC = [['เพจบริษัท','company'],['เพจส่วนตัว','own'],['Lead TIS',null],['อื่นๆ','other']];
  let fcLoading = null;
  // ใช้คำขอเดิมถ้ากำลังโหลดอยู่ หน้าจะได้ไม่ถูกวาดซ้ำระหว่างแคปภาพ
  function loadForecast() {
    fcLoading = fcLoading || Promise.all([fetchForecast(), fetchBig()]).finally(() => { fcLoading = null; });
    return fcLoading;
  }
  // ก่อนแคปรูปส่ง LINE ต้องล้างตัวกรอง ไม่ให้รูปติดสีจาง
  window.dashForecastReady = async () => { sel = null; closePop(); await loadForecast(); render(); if (fcError) throw new Error('ดึงชีทคาดจองไม่ได้: ' + fcError); if (bigError) throw new Error('ดึงคาดจองรถใหญ่ไม่ได้: ' + bigError); };
  async function fetchForecast() {
    try {
      const res = await callGS({ action: 'getForecast' });
      fc = res.data || null;
      fcError = fc ? '' : (res.message || 'Apps Script ยังไม่ได้ Deploy เวอร์ชันใหม่');
    } catch (e) { fc = null; fcError = e.message; }
    if ($('page-dashboard').classList.contains('active')) render();
  }

  async function fetchBig() {
    try {
      const res = await callGS({ action: 'getBigForecast' });
      if (!Array.isArray(res.data)) throw new Error(res.message || 'Apps Script ยังไม่ได้ Deploy เวอร์ชันใหม่');
      big = res.data; bigError = ''; bigReady = true;
    } catch (e) { bigError = e.message; }
    if ($('page-dashboard').classList.contains('active')) render();
  }
  // รายการล่าสุดของ SC ในเดือนนั้น (แถวท้ายสุด = บันทึกล่าสุด)
  const bigOf = (name, month) => big.filter(x => _ssKey(x.name) === _ssKey(name) && x.date.startsWith(month)).slice(-1);
  // ชื่อช่องตัวเลขของแต่ละที่มา (ชีทรถเล็กไม่มี Lead TIS)
  const srcKey = (s, small) => (SRC.find(x => x[0] === s) || [])[1] || (small || s !== 'Lead TIS' ? null : 'lead');

  window.toggleRepMenu = () => $('repMenu').classList.toggle('open');
  const baseSwitch = switchTab;
  switchTab = function (tab) {
    baseSwitch(tab);
    $('repMenu').classList.remove('open');
    const isRep = REPORTS.includes(tab);
    $('tab-reports').classList.toggle('active', isRep);
    $('tab-reports').textContent = (isRep ? $('tab-' + tab).textContent : '📊 รายงาน') + ' ▾';
    if (tab === 'dashboard') { render(); loadForecast(); }
    else { sel = null; closePop(); closeForm(); $('dbChip')?.remove(); $('dbTip')?.remove(); }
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
    // คาดจอง/คาดปล่อย: รถเล็กจากชีทที่แชร์, รถใหญ่จากฟอร์ม ไม่มีข้อมูล = null
    const small = dept.suffix === 'Small';
    const found = !small ? bigOf(name, ym)
      : fcReady() ? [...fc.pup, ...fc.mux].filter(x => _ssKey(x.name) === _ssKey(name)) : [];
    return {
      name, team: sc['ทีม'] || '(ไม่ระบุ)', found, small,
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
    const sheet = k => p.found.length ? p.found.reduce((a, x) => a + x[k], 0) : !p.small && bigReady ? 0 : null;
    const key = f && f.type === 'src' ? srcKey(f.v, p.small) : null;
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
    `<td class="${k}${v[k] ? '' : ' z'}">${num(v[k], k, v.list[k], `${l} · ${who}`)}${k === 'sum' && v.sum ? `<small class="db-br">(${v.carry}+<b class="${v.nw ? '' : 'z'}">${v.nw}</b>)</small>` : ''}</td>`).join('');

  function sourceHtml(dept, people, f) {
    const d = dept.suffix, small = d === 'Small', useFc = small && fcReady();
    const chosen = people.filter(p => personOk(f, p));
    const rf = f && f.type === 'model' ? f : null;
    const all = k => chosen.flatMap(p => p[k]).filter(r => recOk(rf, r));
    const carry = all('carry'), nw = all('nw');
    const byPerson = f && (f.type === 'sc' || f.type === 'team');
    const cards = (title, c, n, sheet) => `<h4>แหล่งที่มา${title}</h4><div class="db-scroll"><table class="db-table db-srct"><thead><tr><th rowspan="2">ที่มา</th><th rowspan="2" class="ey">คาดจอง</th><th colspan="2" class="bk">รวมยอดจอง</th></tr><tr><th class="bk">จองยกมา</th><th class="bk">จองใหม่ <small>(ในเดือน)</small></th></tr></thead><tbody>` + SRC.map(([s], i) => {
      const key = srcKey(s, small);
      const ebk = key && sheet ? sheet.reduce((a, x) => a + x[key], 0) : '—';
      const cl = c.filter(r => srcOf(r) === s), nl = n.filter(r => srcOf(r) === s);
      const dim = f && f.type === 'src' && f.v !== s ? ' db-dim' : '';
      const td = (cls, val, html) => `<td class="${cls}${val && val !== '—' ? '' : ' z'}">${html}</td>`;
      return `<tr class="s${i}${dim}"><td class="db-pick" ${pickable(d, 'src', s)}>${s}</td>`
        + td('ey', ebk, ebk)
        + td('bk', cl.length, num(cl.length, 'carry', cl, `จองยกมา${title} · ${s}`))
        + td('bk', nl.length, num(nl.length, 'nw', nl, `จองใหม่${title} · ${s}`)) + '</tr>';
    }).join('') + '</tbody></table></div>';

    if (!small) {
      const rows = rf ? [] : chosen.flatMap(p => p.found);
      return cards('', carry, nw, !rf && bigReady ? rows : null)
        + (bigError ? `<p class="db-note">ดึงคาดจองไม่ได้: ${escHtml(bigError)}</p>` : '');
    }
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
    return `<section class="card db-dept ${d}${sel && sel.d !== d ? ' db-dim' : ''}"><h3>${dept.name}${d === 'Small' ? '' : ' <button type="button" class="db-fcbtn" data-fcform data-html2canvas-ignore>+ บันทึกคาดจอง/คาดปล่อย</button>'}</h3>
      <div class="db-kpis">${KEYS.map(([k, l, small]) => `<div class="${k}">${icon(k)}<em class="db-kv"><strong>${kpi(k, t[k])}</strong><span>${l}${small ? ` <small>${small}</small>` : ''}</span>${k === 'sum' ? `<small class="db-sub">(ยกมา <b>${kpi('carry', t.carry)}</b> + จองใหม่ <b>${kpi('nw', t.nw)}</b>)</small>` : ''}</em></div>`).join('')}</div>
      <div class="db-scroll"><table class="db-table db-sc"><thead><tr><th>ทีม / SC</th>${KEYS.map(k => `<th>${k[1]}</th>`).join('')}</tr></thead>${rows || ''}</table></div>
      <p class="db-foot">รวมยอดจอง = จองยกมา + จองใหม่ (จองในเดือน)</p>
      ${charts}${sourceHtml(dept, people, f)}</section>`;
  }

  const table = (heads, rows) => `<div class="db-scroll"><table class="db-list"><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${escHtml(c || '—')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const newest = (list, key) => [...list].sort((a, b) => (parseThDate(b[key]) || 0) - (parseThDate(a[key]) || 0));

  function closePop() { $('dbPop')?.remove(); }
  function openPop({ k, list, title }) {
    closePop();
    const html = k === 'rs'
      ? table(['วันที่ปล่อย','ลูกค้า','รุ่นรถ1','ชื่อรุ่นรถ','เลขเครื่อง','ไฟแนนซ์','วันที่จอง','SC'], newest(list, 'วันที่ปล่อย').map(r =>
          [day(r['วันที่ปล่อย']), r['ชื่อลูกค้า'], modelOf(r), carName(r), r['เลขเครื่อง'], r['ไฟแนนซ์'], day(r['วันที่จอง']), r['ที่ปรึกษาการขาย']]))
      : table(['วันที่จอง','ลูกค้า','รุ่นรถ1','ชื่อรุ่นรถ','แหล่งที่มา','ไฟแนนซ์','SC'], newest(list, 'วันที่จอง').map(r =>
          [day(r['วันที่จอง']), r['ชื่อลูกค้า'], modelOf(r), carName(r), r['ที่มาลูกค้า'], r['ไฟแนนซ์'], r['ที่ปรึกษาการขาย']]));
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

  // ── ฟอร์มบันทึกคาดจอง/คาดปล่อย รถใหญ่ ──
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: `
    .db-fcbtn{float:right;font:inherit;font-size:13px;padding:4px 10px;border:1px solid #1c3766;border-radius:6px;background:#fff;color:#1c3766;cursor:pointer}
    #dbForm{position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:12px}
    #dbForm form{background:#fff;color:#222;border-radius:10px;padding:18px;width:100%;max-width:380px;max-height:100%;overflow:auto}
    #dbForm label{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:8px 0}
    #dbForm input,#dbForm select{font:inherit;width:190px;padding:6px;border:1px solid #bbb;border-radius:6px}
    #dbForm fieldset{border:1px solid #ddd;border-radius:8px;margin:8px 0}
    #dbForm .msg{min-height:1.4em;margin:6px 0;color:#b42318}
    #dbForm .msg.good{color:#1f7a33}
    #dbForm footer{display:flex;justify-content:flex-end;gap:8px}
    #dbForm footer button{font:inherit;padding:6px 16px;border-radius:6px;border:1px solid #1c3766;background:#fff;color:#1c3766;cursor:pointer}
    #dbForm footer button[type=submit]{background:#1c3766;color:#fff}
    #dbForm footer button:disabled{opacity:.45;cursor:default}` }));

  const FIELDS = ['ebk', 'company', 'own', 'lead', 'other', 'ers'];
  function closeForm() { $('dbForm')?.remove(); }
  function openForm() {
    closeForm(); closePop(); hideTip();
    const dept = SALES_DEPTS.find(d => d.suffix !== 'Small');
    const names = meta.sc.filter(s => (s['ฝ่าย'] || '').includes(dept.key)).map(s => s['ที่ปรึกษาการขาย']);
    const input = (name, label) => `<label>${label}<input name="${name}" type="number" min="0" step="1" inputmode="numeric" required></label>`;
    const el = Object.assign(document.createElement('div'), { id: 'dbForm' });
    el.innerHTML = `<form><b>บันทึกคาดจอง/คาดปล่อย · ${escHtml(dept.name)}</b>
      <label>วันที่บันทึก<input name="date" type="date" required value="${formatDateInput(new Date())}"></label>
      <label>SC<select name="sc" required><option value="">— เลือก —</option>${names.map(n => `<option>${escHtml(n)}</option>`).join('')}</select></label>
      ${input('ebk', 'คาดจอง')}
      <fieldset><legend>แหล่งที่มาของคาดจอง</legend>${SRC.map(([s]) => input(srcKey(s, false), s)).join('')}</fieldset>
      ${input('ers', 'คาดปล่อย')}
      <p class="msg" role="status"></p>
      <footer><button type="button" data-close>ปิด</button><button type="submit">บันทึก</button></footer></form>`;
    document.body.appendChild(el);

    const form = el.querySelector('form'), msg = el.querySelector('.msg'), save = el.querySelector('[type=submit]');
    const at = n => form.elements[n];
    let saving = false;
    const check = () => {
      const src = SRC.map(([s]) => at(srcKey(s, false)).value);
      const sum = src.reduce((a, v) => a + Number(v || 0), 0), total = at('ebk').value;
      const diff = sum - Number(total || 0), filled = total !== '' && src.every(v => v !== '');
      msg.textContent = total === '' ? '' : diff === 0 ? `รวมแหล่งที่มา ${sum} คัน ตรงกับคาดจอง`
        : `รวมแหล่งที่มา ${sum} คัน ${diff < 0 ? 'ขาด' : 'เกิน'} ${Math.abs(diff)} คัน`;
      msg.classList.toggle('good', diff === 0);
      save.disabled = saving || !filled || diff !== 0;
    };
    // เลือก SC/วันที่ แล้วเติมค่าที่เคยบันทึกของเดือนนั้นให้แก้ต่อ
    const prefill = () => {
      const old = at('sc').value && at('date').value ? bigOf(at('sc').value, at('date').value.slice(0, 7))[0] : null;
      FIELDS.forEach(k => at(k).value = old ? old[k] : '');
      check();
    };
    at('date').onchange = at('sc').onchange = prefill;
    form.oninput = e => { if (!['date', 'sc'].includes(e.target.name)) check(); };
    el.querySelector('[data-close]').onclick = closeForm;
    form.onsubmit = async e => {
      e.preventDefault();
      check();
      if (save.disabled) return;
      const date = at('date').value;
      const data = { action: 'saveBigForecast', date, name: at('sc').value };
      FIELDS.forEach(k => data[k] = at(k).value);
      saving = true; save.disabled = true;
      msg.classList.remove('good'); msg.textContent = 'กำลังบันทึก…';
      try {
        const res = await callGS(data);
        if (!res.ok) throw new Error(res.error || res.message || 'Apps Script ยังไม่ได้ Deploy เวอร์ชันใหม่');
        if (fcLoading) await fcLoading;
        await fetchBig();
        ym = date.slice(0, 7); sel = null; render();
        closeForm();
      } catch (err) {
        saving = false; check();
        msg.classList.remove('good'); msg.textContent = 'บันทึกไม่สำเร็จ: ' + err.message;
      }
    };
    check();
  }

  $('dbBody').addEventListener('click', e => {
    if (e.target.closest('[data-fcform]')) return openForm();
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
    body.innerHTML = `<div class="db-grid">${groups.map(g => deptHtml(...g)).join('')}</div>
      <p class="db-note">คาดจองและคาดปล่อย: รถเล็กมาจากชีทที่แชร์ รถใหญ่มาจากฟอร์ม · คลิกตัวเลขเพื่อดูรายชื่อ คลิกชื่อ SC ทีม รุ่น หรือที่มาเพื่อกรอง</p>`;
    renderChip(groups);
  }
})();
