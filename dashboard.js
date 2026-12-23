// แดชบอร์ดการขาย + เมนูรวมแท็บรายงาน (ต้องโหลดหลัง app.js)
(function () {
  const REPORTS = ['report1','report2','report3','release','custlist','summary','sales','salesum'];
  const $ = id => document.getElementById(id);
  let ym = formatDateInput(new Date()).slice(0, 7);

  let fc = null, fcError = '';
  const SRC = [['เพจบริษัท','company'],['เพจส่วนตัว','own'],['Lead TIS',null],['อื่นๆ','other']];
  let fcLoading = null;
  // ใช้คำขอเดิมถ้ากำลังโหลดอยู่ หน้าจะได้ไม่ถูกวาดซ้ำระหว่างแคปภาพ
  function loadForecast() {
    fcLoading = fcLoading || fetchForecast().finally(() => { fcLoading = null; });
    return fcLoading;
  }
  window.dashForecastReady = async () => { await loadForecast(); if (fcError) throw new Error('ดึงชีทคาดจองไม่ได้: ' + fcError); };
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
  window.setDashMonth = v => { if (v) { ym = v; render(); } };

  const KEYS = [['ebk','คาดจอง'],['nw','จองใหม่','(จองในเดือน)'],['sum','รวมยอดจอง'],['ers','คาดปล่อย'],['rs','ปล่อยแล้ว','(ในเดือน)'],['cl','ถอนจอง']];
  const fcReady = () => !!fc && !!fc.pup[0] && 'other' in fc.pup[0] && fc.period.includes(thMonthYear(ym));

  function statsFor(dept, sc) {
    const name = sc['ที่ปรึกษาการขาย'];
    const own = r => { const m = _salesModel1(r); return !m || !_salesOtherDept(dept, m); };
    const mine = allBookings.filter(r => r['ที่ปรึกษาการขาย'] === name && own(r));
    const inMonth = d => !!d && !!parseThDate(d) && dateMatchMonth(d, ym);
    const monthStart = new Date(ym + '-01T00:00:00').getTime();
    const carry = mine.filter(r => { const t = parseThDate(r['วันที่จอง']); return t && t < monthStart && (isBK(r['สถานะ']) || isERS(r['สถานะ'])); });
    const nw = mine.filter(r => inMonth(r['วันที่จอง']) && !isCL(r['สถานะ']) && !isEBK(r['สถานะ']) && !isPS(r['สถานะ']));
    // คาดจอง/คาดปล่อย จากชีท (มีเฉพาะรถเล็ก) ไม่มีข้อมูล = null
    const found = dept.suffix === 'Small' && fcReady()
      ? [...fc.pup, ...fc.mux].filter(x => _ssKey(x.name) === _ssKey(name)) : [];
    const fromSheet = k => found.length ? found.reduce((a, x) => a + x[k], 0) : null;
    return {
      name, team: sc['ทีม'] || '(ไม่ระบุ)', bkRows: [...carry, ...nw],
      ebk: fromSheet('ebk'),
      nw: nw.length,
      carry: carry.length,
      sum: carry.length + nw.length,
      ers: fromSheet('ers'),
      rs: mine.filter(r => inMonth(r['วันที่ปล่อย'])).length,
      cl: mine.filter(r => isCL(r['สถานะ']) && inMonth(r['วันที่ยกเลิกจอง'])).length,
    };
  }
  const total = list => Object.fromEntries([...KEYS, ['carry']].map(([k]) =>
    [k, list.length && list.every(p => p[k] === null) ? null : list.reduce((a, p) => a + (p[k] || 0), 0)]));
  const cells = v => KEYS.map(([k]) => `<td class="${k}${v[k] ? '' : ' z'}">${v[k] ?? '—'}</td>`).join('');

  // การ์ดแหล่งที่มา: คาดจองจากชีท (เฉพาะรถเล็ก), ยกมา/จองใหม่จากเว็บ
  function sourceHtml(dept, people) {
    const small = dept.suffix === 'Small';
    const monthStart = new Date(ym + '-01T00:00:00').getTime();
    const inMonth = d => !!d && !!parseThDate(d) && dateMatchMonth(d, ym);
    const names = new Set(people.map(p => p.name));
    const own = r => { const m = _salesModel1(r); return !m || !_salesOtherDept(dept, m); };
    const mine = allBookings.filter(r => names.has(r['ที่ปรึกษาการขาย']) && own(r));
    const carry = mine.filter(r => { const t = parseThDate(r['วันที่จอง']); return t && t < monthStart && (isBK(r['สถานะ']) || isERS(r['สถานะ'])); });
    const nw = mine.filter(r => inMonth(r['วันที่จอง']) && !isCL(r['สถานะ']) && !isEBK(r['สถานะ']) && !isPS(r['สถานะ']));
    const srcOf = r => SRC.slice(0, 3).some(x => x[0] === r['ที่มาลูกค้า']) ? r['ที่มาลูกค้า'] : 'อื่นๆ';
    const isMux = r => String(_salesModel1(r) || r['รุ่นรถ'] || '').toUpperCase().includes('MU-X');
    const useFc = small && fcReady();

    // แถว = ที่มาลูกค้า, คอลัมน์ = คาดจอง / จองยกมา / จองใหม่
    const cards = (title, c, n, list) => `<h4>แหล่งที่มา${title}</h4><div class="db-scroll"><table class="db-table db-srct"><thead><tr><th rowspan="2">ที่มา</th><th rowspan="2" class="ey">คาดจอง</th><th colspan="2" class="bk">รวมยอดจอง</th></tr><tr><th class="bk">จองยกมา</th><th class="bk">จองใหม่ <small>(ในเดือน)</small></th></tr></thead><tbody>` + SRC.map(([s, key], i) => {
      const ebk = key && list ? list.reduce((a, x) => a + x[key], 0) : '—';
      const vals = [ebk, c.filter(r => srcOf(r) === s).length, n.filter(r => srcOf(r) === s).length];
      return `<tr class="s${i}"><td>${s}</td>${vals.map((v, j) => `<td class="${j ? 'bk' : 'ey'}${v && v !== '—' ? '' : ' z'}">${v}</td>`).join('')}</tr>`;
    }).join('') + '</tbody></table></div>';

    if (!small) return cards('', carry, nw, null);
    const note = useFc ? `คาดจอง: ${escHtml(fc.period.replace('ช่วงระหว่างวันที่', '').trim())}`
      : fcError ? `ดึงชีทไม่ได้: ${escHtml(fcError)}` : 'คาดจอง: รอข้อมูลของเดือนนี้';
    return cards(' P-UP', carry.filter(r => !isMux(r)), nw.filter(r => !isMux(r)), useFc ? fc.pup : null) +
      cards(' MU-X', carry.filter(isMux), nw.filter(isMux), useFc ? fc.mux : null) +
      `<p class="db-note">${note}</p>`;
  }

  function deptHtml(dept, people) {
    const t = total(people);
    const teams = {};
    people.forEach(p => (teams[p.team] = teams[p.team] || []).push(p));
    const rows = Object.entries(teams).map(([team, m]) =>
      `<tbody><tr class="tm"><td>${escHtml(teamLabel(dept.name, team))}</td>${cells(total(m))}</tr>` +
      m.map(p => `<tr><td>${escHtml(p.name)}</td>${cells(p)}</tr>`).join('') + '</tbody>').join('');
    const models = {};
    people.forEach(p => p.bkRows.forEach(r => { const m = _salesModel1(r) || 'อื่นๆ'; models[m] = (models[m] || 0) + 1; }));
    const max = Math.max(1, ...Object.values(models));
    const bars = Object.entries(models).sort((a, b) => b[1] - a[1]).map(([m, n]) =>
      `<div class="db-bar"><span>${escHtml(m)}</span><i><b style="width:${n / max * 100}%"></b></i><em>${n}</em></div>`).join('');
    return `<section class="card db-dept ${dept.suffix}"><h3>${dept.name}</h3>
      <div class="db-kpis">${KEYS.map(([k, l, small]) => `<div class="${k}"><strong>${t[k] ?? '—'}</strong><span>${l}${small ? ` <small>${small}</small>` : ''}</span>${k === 'sum' ? `<small class="db-sub">(ยกมา <b>${t.carry}</b> + จองใหม่ <b>${t.nw}</b>)</small>` : ''}</div>`).join('')}</div>
      <div class="db-scroll"><table class="db-table"><thead><tr><th>ทีม / SC</th>${KEYS.map(k => `<th>${k[1]}</th>`).join('')}</tr></thead>${rows || ''}</table></div>
      <h4>ยอดจองทั้งหมด (แยกตามรุ่น)</h4>${bars || '<div class="empty">ไม่มีข้อมูล</div>'}${sourceHtml(dept, people)}</section>`;
  }

  function render() {
    const body = $('dbBody');
    $('dbMonth').value = ym;
    $('dbPeriod').textContent = `ประจำเดือน ${thMonthYear(ym)}`;
    $('dbAsOf').textContent = `ข้อมูล ณ วันที่ ${thDateFull(new Date())}`;
    if (!allBookings.length || !meta.sc.length) { body.innerHTML = '<div class="empty">กำลังโหลดข้อมูล หรือยังไม่มีข้อมูล</div>'; return; }
    const groups = SALES_DEPTS.map(d => [d, meta.sc.filter(s => (s['ฝ่าย'] || '').includes(d.key))
      .sort((a, b) => (a['ทีม'] || '').localeCompare(b['ทีม'] || '', 'th') || parseInt(a['ลำดับ'] || 99) - parseInt(b['ลำดับ'] || 99))
      .map(s => statsFor(d, s))]);
    const all = total(groups.flatMap(g => g[1]));
    const [y, m] = ym.split('-').map(Number);
    const label = thMonth(ym);
    const tg = allTargets.find(x => x['เดือน'] === label);
    const goal = tg ? parseInt(tg['เป้าการจำหน่าย']) || 0 : 0;
    const pct = goal ? Math.round(all.rs / goal * 100) : 0;
    body.innerHTML = `<div class="card db-goal"><div><span>ปล่อยแล้วรวมสองฝ่าย</span><strong>${all.rs}${goal ? ' / ' + goal : ''} คัน</strong></div>
      ${goal ? `<i><b style="width:${Math.min(pct, 100)}%"></b></i><div><span>${pct}% ของเป้า</span><strong>${all.rs >= goal ? 'ถึงเป้าแล้ว' : 'ขาดอีก ' + (goal - all.rs) + ' คัน'}</strong></div>` : '<span>ยังไม่ได้ตั้งเป้าของเดือนนี้</span>'}</div>
      <div class="db-grid">${groups.map(g => deptHtml(...g)).join('')}</div>
      <p class="db-note">รวมยอดจอง = ยกมา + จองใหม่ · คาดจองและคาดปล่อยมาจากชีทที่แชร์</p>`;
  }
})();
