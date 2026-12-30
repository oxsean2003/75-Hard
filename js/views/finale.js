// The finale screen (Today tab once all 75 days are done): what the 75 days add up to.
// Numbers come from Finale.summary (pure, tested); this file only lays them out. Cards with nothing to say are left out.
(function (root) {
  'use strict';

  const WEEKDAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  
  const fmtDate = (key, withYear) => {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: withYear ? 'numeric' : undefined });
  };
  const hhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
  const num = (n) => Number(n).toLocaleString('he-IL');
  const signed = (d) => (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d);
  const chip = (value, label) => `<div class="chip"><b>${value}</b><span>${label}</span></div>`;

  function heroHtml(app, f) {
    const { esc } = app;
    const story = f.previousAttempts === 0
      ? 'בניסיון הראשון, בלי איפוס אחד.'
      : `ניסיון מספר ${f.attempt}. לפניו היו ${f.previousAttempts} ניסיונות, והארוך שבהם נמשך ${f.previousBestDays} ימים.`;
    return `<div class="panel center fin-hero"><h1 class="big-h">75 / 75</h1>
      <p>${esc(fmtDate(f.startDate, false))} – ${esc(fmtDate(f.endDate, true))}</p>
      <p><b>${esc(story)}</b></p></div>`;
  }

  function photosHtml(f) {
    if (f.photoDays < 2) return '';
    return `<section class="card fin-ba"><h3 class="st-h">קודם ואחרי</h3>
      <div class="cmp"><figure><img id="finFirst" alt=""><figcaption id="finFirstCap"></figcaption></figure>
      <figure><img id="finLast" alt=""><figcaption id="finLastCap"></figcaption></figure></div>
      <button class="btn" data-act="slideshow">הפעלת סרטון ההתקדמות</button></section>`;
  }

  function bigNumbersHtml(f) {
    const meals = f.meals;
    return `<section class="card"><h3 class="st-h">המספרים הגדולים</h3>
      <div class="streak-bar">${chip(num(f.sessions), 'אימונים')}${chip(num(f.workoutHours), 'שעות אימון')}</div>
      <p class="note-l">${f.workoutDaysEquivalent >= 1 ? `זה ${num(f.workoutDaysEquivalent)} ימים שלמים של 24 שעות, ברצף, רק של אימון. ` : ''}${f.doubleDays === 75 ? 'שני אימונים בכל אחד מ-75 הימים.' : `שני אימונים ב-${f.doubleDays} ימים.`}</p>
      <div class="streak-bar">${chip(num(f.waterLiters), 'ליטר מים')}${chip(num(f.pages), 'עמודים')}${meals.logged ? chip(num(meals.logged), 'ארוחות שנרשמו') : ''}</div>
      <p class="note-l">המים: בערך ${num(f.waterBottles)} בקבוקים של 1.5 ליטר. הקריאה: ${f.readDays} ימים × ${Finale.PAGES_PER_DAY} עמודים.</p></section>`;
  }

  function bodyHtml(f) {
    const rows = [];
    if (f.weight) rows.push(`<p><b>משקל:</b> ${f.weight.from} → ${f.weight.to} ק״ג <span class="fin-delta">(${signed(f.weight.diff)})</span></p>`);
    if (f.waist) rows.push(`<p><b>היקף מותן:</b> ${f.waist.from} → ${f.waist.to} ס״מ <span class="fin-delta">(${signed(f.waist.diff)})</span></p>`);
    if (!rows.length) return '';
    return `<section class="card"><h3 class="st-h">הגוף</h3>${rows.join('')}
      <p class="note-l">מהמדידה הראשונה למדידה האחרונה בתקופה.</p></section>`;
  }

  function athleteHtml(app, f) {
    const { esc } = app;
    const lines = [];
    if (f.catTop) lines.push(`<p><b>הסוג שחזר הכי הרבה:</b> ${esc(f.catTop.name)} (${f.catTop.count} אימונים)</p>`);
    if (f.plansTop.length) lines.push(`<p><b>האימונים החוזרים:</b> ${f.plansTop.map((p) => `${esc(p.name)} (${p.count})`).join(' · ')}</p>`);
    if (f.avgEarlyMin != null) lines.push(`<p><b>מתי מתאמנים:</b> האימון הראשון ביום בסביבות ${hhmm(f.avgEarlyMin)}, השני בסביבות ${hhmm(f.avgLateMin)}</p>`);
    if (f.weekdayTop != null) lines.push(`<p><b>יום האימון החזק:</b> יום ${WEEKDAYS[f.weekdayTop]}</p>`);
    if (f.longest) lines.push(`<p><b>האימון הארוך ביותר:</b> ${f.longest} דקות${f.longestDay ? ` (${esc(fmtDate(f.longestDay, false))})` : ''}</p>`);
    if (f.sessions) lines.push(`<p><b>בחוץ:</b> ${f.outdoorPct}% מהאימונים (${f.outdoor} מתוך ${f.sessions})</p>`);
    if (f.weeksFull > 0) lines.push(`<p><b>שבועות במכסה מלאה:</b> ${f.weeksFull} מתוך ${f.weeksTotal} שבועות מלאים</p>`);
    return lines.length ? `<section class="card"><h3 class="st-h">איך אתם מתאמנים</h3>${lines.join('')}</section>` : '';
  }

  function heatHtml(f) {
    if (!f.heatMax) return '';
    const cells = f.heat.map((m, i) => {
      const lvl = m ? Math.min(4, Math.max(1, Math.ceil((m / f.heatMax) * 4))) : 0;
      return `<i class="hl-${lvl}" title="יום ${i + 1}: ${m} דקות"></i>`;
    }).join('');
    return `<section class="card"><h3 class="st-h">75 הימים שלכם</h3><div class="fin-heat" dir="ltr">${cells}</div>
      <p class="note-l">כל ריבוע הוא יום, מיום 1 ועד יום 75. ככל שהצבע חזק יותר, יותר דקות אימון באותו יום (עד ${f.heatMax} דקות).</p></section>`;
  }

  function foodHtml(app, f) {
    const { esc } = app, m = f.meals;
    if (!m.days) return '';
    const lines = [`<p><b>ארוחות שנרשמו:</b> ${m.logged} מתוך ${m.possible} (${m.rate}%)</p>`];
    if (m.plate.total) lines.push(`<p><b>צלחות מלאות:</b> ${m.plate.complete} מתוך ${m.plate.total} שנבנו בבונה הצלחת</p>`);
    if (f.protein) lines.push(`<p><b>מקור החלבון מספר 1:</b> ${esc(f.protein.name)} (${f.protein.count} ארוחות)</p>`);
    if (f.topItem) lines.push(`<p><b>המרכיב שחזר הכי הרבה:</b> ${esc(f.topItem.name)} (${f.topItem.count} פעמים)</p>`);
    return `<section class="card"><h3 class="st-h">האוכל</h3>${lines.join('')}</section>`;
  }

  function habitsHtml(f) {
    const lines = [`<p><b>מים:</b> הגעתם ל-3.8 ליטר ב-${f.waterFull} ימים מתוך 75</p>`];
    if (f.avgCloseMin != null) lines.push(`<p><b>סוגרים את היום:</b> בדרך כלל בסביבות ${hhmm(f.avgCloseMin)}</p>`);
    if (f.manualClose || f.autoClose) lines.push(`<p><b>סגירת יום:</b> ${f.manualClose} ימים סגרתם בעצמכם${f.autoClose ? `, ${f.autoClose} נסגרו אוטומטית` : ''}</p>`);
    return `<section class="card"><h3 class="st-h">הרגלים</h3>${lines.join('')}</section>`;
  }

  function nextHtml(app) {
    const t = app.state.lastBackupAt;
    const when = t ? new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'long' }) : null;
    return `<section class="card"><h3 class="st-h">לפני שסוגרים</h3>
      <p>הכול נשמר רק במכשיר הזה. גבו עכשיו, כדי ששום דבר מ-75 הימים לא יילך לאיבוד.</p>
      <button class="btn primary big" data-act="exportBackup" data-full="1">גיבוי מלא (כולל תמונות)</button>
      <p class="note-l">${when ? `הגיבוי האחרון: ${app.esc(when)}.` : 'עוד לא נעשה גיבוי.'}</p></section>`;
  }

  function render(app) {
    const f = Finale.summary(app.state);
    if (!f) return '<div class="panel center"><h1 class="big-h">75 / 75</h1><p>סיימתם את האתגר.</p></div>';
    return `<div class="fin">${heroHtml(app, f)}${photosHtml(f)}${bigNumbersHtml(f)}${bodyHtml(f)}${athleteHtml(app, f)}${heatHtml(f)}${foodHtml(app, f)}${habitsHtml(f)}${nextHtml(app)}</div>`;
  }

  // before / after: the first and the last photo of the run
  async function after(app) {
    const first = document.getElementById('finFirst'), last = document.getElementById('finLast');
    if (!first || !last || !app.state.run) return;
    try {
      const run = app.state.run, end = Day.addDays(run.startDate, Day.TOTAL_DAYS - 1);
      const keys = (await Photos.keys()).sort().filter((k) => k >= run.startDate && k <= end);
      if (keys.length < 2) { const card = first.closest('.fin-ba'); if (card) card.querySelector('.cmp').innerHTML = '<p class="note-l">התמונות לא נמצאו במכשיר הזה.</p>'; return; }
      const [a, b] = [keys[0], keys[keys.length - 1]];
      const [ua, ub] = await Promise.all([Photos.url(a), Photos.url(b)]);
      if (ua && document.getElementById('finFirst')) { first.src = ua; document.getElementById('finFirstCap').textContent = fmtDate(a, false); }
      if (ub && document.getElementById('finLast')) { last.src = ub; document.getElementById('finLastCap').textContent = fmtDate(b, false); }
    } catch (e) { /* photos unreadable: the card just stays empty */ }
  }

  root.Views = root.Views || {};
  root.Views.finale = { render, after };
})(typeof globalThis !== 'undefined' ? globalThis : this);
