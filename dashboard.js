// แดชบอร์ดการขาย + เมนูรวมแท็บรายงาน (ต้องโหลดหลัง app.js)
(function () {
  const REPORTS = ['report1','report2','report3','release','custlist','summary','sales','salesum'];
  const $ = id => document.getElementById(id);
  let ym = formatDateInput(new Date()).slice(0, 7);

  window.toggleRepMenu = () => $('repMenu').classList.toggle('open');
  const baseSwitch = switchTab;
  switchTab = function (tab) {
    baseSwitch(tab);
    $('repMenu').classList.remove('open');
    const isRep = REPORTS.includes(tab);
    $('tab-reports').classList.toggle('active', isRep);
    $('tab-reports').textContent = (isRep ? $('tab-' + tab).textContent : '📊 รายงาน') + ' ▾';
    if (tab === 'dashboard') render();
  };
  const baseLoad = loadBookings;
  loadBookings = async function () {
    await baseLoad();
    if ($('page-dashboard').classList.contains('active')) render();
  };
  window.setDashMonth = v => { if (v) { ym = v; render(); } };

  const KEYS = [['nw','จองใหม่'],['bk','จองค้างส่ง'],['old','ค้างเกิน 30 วัน'],['ers','คาดปล่อย'],['rs','ปล่อยแล้ว'],['cl','ยกเลิก']];

  function statsFor(dept, sc) {
    const name = sc['ที่ปรึกษาการขาย'];
    const own = r => { const m = _salesModel1(r); return !m || !_salesOtherDept(dept, m); };
    const s = _salesRowsForSC(name, allBookings, ym);
    const mine = allBookings.filter(r => r['ที่ปรึกษาการขาย'] === name && own(r));
    const bk = s.bk.filter(own);
    const limit = Date.now() - 30 * 86400000;
    return {
      name, team: sc['ทีม'] || '(ไม่ระบุ)', bkRows: bk,
      nw: mine.filter(r => dateMatchMonth(r['วันที่จอง'] || '-', ym) && !isCL(r['สถานะ']) && !isEBK(r['สถานะ']) && !isPS(r['สถานะ'])).length,
      bk: bk.length,
      old: bk.filter(r => { const t = parseThDate(r['วันที่จอง']); return t && t < limit; }).length,
      ers: bk.filter(r => isERS(r['สถานะ'])).length,
      rs: s.rs.filter(own).length,
      cl: mine.filter(r => isCL(r['สถานะ']) && r['วันที่ยกเลิกจอง'] && dateMatchMonth(r['วันที่ยกเลิกจอง'], ym)).length,
    };
  }
  const total = list => Object.fromEntries(KEYS.map(([k]) => [k, list.reduce((a, p) => a + p[k], 0)]));
  const cells = v => KEYS.map(([k]) => `<td class="${k}${v[k] ? '' : ' z'}">${v[k]}</td>`).join('');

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
      <div class="db-kpis">${KEYS.map(([k, l]) => `<div class="${k}"><strong>${t[k]}</strong><span>${l}</span></div>`).join('')}</div>
      <div class="db-scroll"><table class="db-table"><thead><tr><th>ทีม / SC</th>${KEYS.map(k => `<th>${k[1]}</th>`).join('')}</tr></thead>${rows || ''}</table></div>
      <h4>จองค้างส่ง แยกตามรุ่น</h4>${bars || '<div class="empty">ไม่มีข้อมูล</div>'}</section>`;
  }

  function render() {
    const body = $('dbBody');
    $('dbMonth').value = ym;
    $('dbTitle').textContent = `แดชบอร์ดการขาย (สาขา สุวินทวงศ์) ประจำเดือน ${thMonthYear(ym)}`;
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
      <p class="db-note">จองค้างส่ง, คาดปล่อย และค้างเกิน 30 วัน นับจากสถานะปัจจุบัน · ค้างเกิน 30 วันนับถึงวันนี้</p>`;
  }
})();
