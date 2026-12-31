// Progress tab: photos (grid, compare, slideshow), weekly measurements with charts,
// milestones and the history of attempts. Also the milestone dialog.
(function (root) {
  'use strict';

  const D = Day;
  const ui = { all: false, a: null, b: null };

  const MILESTONE_TEXT = {
    7: ['שבוע שלם', 'שבעה ימים בלי לפספס. ההרגל מתחיל להיבנות.'],
    25: ['25 ימים', 'שליש מהאתגר מאחוריכם. עכשיו זה כבר חלק מהזהות שלכם.'],
    50: ['50 ימים', 'שני שלישים מאחוריכם. נשארו עוד 25 ימים בלבד.'],
    75: ['75 ימים. סיימתם.', 'עשיתם את זה: 75 ימים מלאים, בלי לדלג על שום דבר.']
  };

  function fmtShort(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('he-IL', { day: 'numeric', month: 'short' });
  }
  function labelFor(app, key) {
    const run = app.state.run;
    if (run && D.diffDays(run.startDate, key) >= 0) return `יום ${D.dayNumber(app.state, key)} · ${fmtShort(key)}`;
    return fmtShort(key);
  }

  // ---- SVG line chart (kept LTR: oldest on the left, numbers read naturally) ----
  function chart(points, color, unit) {
    if (points.length < 2) return '';
    const W = 300, H = 110, P = 14;
    const vals = points.map((p) => p.v), min = Math.min(...vals), max = Math.max(...vals);
    const span = max - min || 1;
    const x = (i) => P + (i * (W - 2 * P)) / (points.length - 1);
    const y = (v) => H - P - ((v - min) / span) * (H - 2 * P);
    const pts = points.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    const dots = points.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3.5" fill="${color}"/>`).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" dir="ltr" role="img" aria-label="גרף">
      <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      ${dots}
      <text x="${P}" y="11" class="ct">${max}${unit}</text><text x="${P}" y="${H - 2}" class="ct">${min}${unit}</text>
      <text x="${W - P}" y="${H - 2}" class="ct" text-anchor="end">${fmtShort(points[points.length - 1].d)}</text>
      <text x="${P + 34}" y="${H - 2}" class="ct">${fmtShort(points[0].d)}</text></svg>`;
  }

  function measureHtml(app, st) {
    const { esc } = app, ms = app.state.measurements;
    const last = ms.length ? ms[ms.length - 1].date : null;
    const stale = st.phase === 'active' && (!last || D.diffDays(last, st.today) >= 7);
    const wPts = ms.filter((m) => m.weight != null).map((m) => ({ d: m.date, v: m.weight }));
    const cPts = ms.filter((m) => m.waist != null).map((m) => ({ d: m.date, v: m.waist }));
    return `<section class="group"><h2>מדידות שבועיות</h2>
      ${stale ? '<div class="banner warn"><b>הגיע זמן למדידה שבועית</b><span>משקל והיקף מותן, באותו תנאים כל פעם (בבוקר, לפני אוכל).</span></div>' : ''}
      <div class="card">
        <div class="two"><label class="field"><span>משקל (ק״ג)</span><input type="number" id="msWeight" inputmode="decimal" step="0.1" min="20" max="400"></label>
        <label class="field"><span>היקף מותן (ס״מ)</span><input type="number" id="msWaist" inputmode="decimal" step="0.1" min="30" max="300"></label></div>
        <label class="field"><span>תאריך</span><input type="date" id="msDate" value="${st.today}"></label>
        <button class="btn primary" data-act="saveMeasure">שמירת מדידה</button></div>
      ${wPts.length ? `<div class="card"><b>משקל</b>${chart(wPts, 'var(--accent)', '')}${wPts.length < 2 ? '<p class="note-l">מדידה שנייה תציג גרף.</p>' : ''}</div>` : ''}
      ${cPts.length ? `<div class="card"><b>היקף מותן</b>${chart(cPts, '#4aa8ff', '')}${cPts.length < 2 ? '<p class="note-l">מדידה שנייה תציג גרף.</p>' : ''}</div>` : ''}
      ${ms.length ? `<div class="card"><table class="tbl"><tr><th>תאריך</th><th>משקל</th><th>מותן</th><th></th></tr>
        ${ms.slice().reverse().slice(0, 12).map((m) => `<tr><td>${esc(fmtShort(m.date))}</td><td>${m.weight != null ? m.weight : '—'}</td><td>${m.waist != null ? m.waist : '—'}</td>
        <td><button class="btn mini" data-act="delMeasure" data-date="${m.date}" aria-label="מחיקה">✕</button></td></tr>`).join('')}</table></div>` : ''}
    </section>`;
  }

  function historyHtml(app, st) {
    const { esc } = app, h = app.state.history;
    if (!h.length) return '';
    return `<section class="group"><h2>ניסיונות קודמים</h2>${h.slice().reverse().map((e) => `<div class="card rd">
      <b>ניסיון ${e.attempt}: הגעתם ליום ${e.dayNumber}</b><span>נפל ב-${esc(fmtShort(e.failedDay))} · חסרו ${e.missing.length} פריטים</span></div>`).join('')}</section>`;
  }

  function milestonesHtml(app) {
    const s = app.state;
    const done = D.MILESTONES.map((n) => {
      if (!s.run) return [n, false];
      const d = s.days[D.addDays(s.run.startDate, n - 1)];
      return [n, !!(d && d.closed && d.closed.ok)];
    });
    return `<div class="streak-bar">${done.map(([n, ok]) => `<div class="chip${ok ? ' earned' : ''}"><b>${n}</b><span>${ok ? 'הושג' : 'ימים'}</span></div>`).join('')}</div>`;
  }

  function render(app, st) {
    const s = app.state;
    return `<h1 class="page-h">התקדמות</h1>
      <div class="streak-bar">
        <div class="chip"><b>${st.doneDays}</b><span>ימים שהושלמו</span></div>
        <div class="chip"><b>${s.best}</b><span>רצף שיא</span></div>
        <div class="chip"><b>${st.attempt || '—'}</b><span>ניסיון</span></div></div>
      ${milestonesHtml(app)}
      ${Views.stats.html(app, st)}
      ${Views.note.wallHtml(app)}
      <section class="group"><h2>תמונות</h2><div id="photoArea"><p class="note-l">טוען…</p></div></section>
      ${measureHtml(app, st)}${historyHtml(app, st)}`;
  }

  // ---- photos (async: IndexedDB) ----
  async function drawPhotos(app) {
    const host = document.getElementById('photoArea');
    if (!host) return;
    let keys;
    try { keys = (await Photos.keys()).sort(); } catch (e) { host.innerHTML = '<p class="note-l">אי אפשר לקרוא את התמונות במכשיר הזה.</p>'; return; }
    const run = app.state.run;
    const list = keys.filter((k) => ui.all || (run && D.diffDays(run.startDate, k) >= 0));
    if (!document.getElementById('photoArea')) return;
    if (!list.length) {
      host.innerHTML = `<p class="note-l">עוד אין תמונות${ui.all ? '' : ' בניסיון הנוכחי'}. מצלמים אחת בכל יום במסך "היום".</p>${keys.length && !ui.all ? '<button class="pill" data-act="photoAll">הצג תמונות מניסיונות קודמים</button>' : ''}`;
      return;
    }
    if (!list.includes(ui.a)) ui.a = list[0];
    if (!list.includes(ui.b)) ui.b = list[list.length - 1];
    const opt = (sel) => list.map((k) => `<option value="${k}"${k === sel ? ' selected' : ''}>${app.esc(labelFor(app, k))}</option>`).join('');
    host.innerHTML = `
      ${list.length > 1 ? `<div class="card"><b>השוואה</b>
        <div class="cmp"><div><select data-change="cmpA" aria-label="תמונה ראשונה">${opt(ui.a)}</select><img class="cmpimg" data-url-key="${ui.a}" alt=""></div>
        <div><select data-change="cmpB" aria-label="תמונה שנייה">${opt(ui.b)}</select><img class="cmpimg" data-url-key="${ui.b}" alt=""></div></div>
        <button class="btn" data-act="slideshow">הפעלת סרטון התקדמות</button></div>` : ''}
      <div class="grid">${list.map((k) => `<button class="gph" data-act="viewPhoto" data-key="${k}"><img data-url-key="${k}" alt="${app.esc(labelFor(app, k))}"><span>${app.esc(labelFor(app, k))}</span></button>`).join('')}</div>
      ${keys.length > list.length || ui.all ? `<button class="pill" data-act="photoAll">${ui.all ? 'רק הניסיון הנוכחי' : 'הצג תמונות מניסיונות קודמים'}</button>` : ''}`;
    host.querySelectorAll('[data-url-key]').forEach((img) => {
      Photos.url(img.dataset.urlKey).then((u) => { if (u) img.src = u; }).catch(() => {});
    });
  }

  // ---------- the progress video ----------
  const SPEEDS = { fast: 450, calm: 1200 };               // ms per photo: the quick flip-book and a calmer one (more time on each picture)
  const PER_PHOTO_MS = SPEEDS.fast, HOLD_LAST_MS = 1500, VID_W = 720, VID_H = 960, VID_FPS = 30;
  function videoMime() {
    if (!root.MediaRecorder || !root.HTMLCanvasElement || !HTMLCanvasElement.prototype.captureStream) return '';
    return ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
      .find((m) => { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } }) || '';
  }
  const loadImg = (u) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
  // Records the photos into a real video file, in real time (the canvas is drawn on a timer while MediaRecorder watches it).
  // opts: { perMs, song: AudioBuffer|null }. A song (picked from the phone, never bundled) is mixed into the file only; it is not played aloud.
  async function renderVideo(items, onProgress, cancelled, opts) {
    const perMs = (opts && opts.perMs) || PER_PHOTO_MS, song = opts && opts.song;
    const mime = videoMime();
    if (!mime) throw new Error('no MediaRecorder');
    const imgs = await Promise.all(items.map((x) => loadImg(x.url)));
    const cv = document.createElement('canvas'); cv.width = VID_W; cv.height = VID_H;
    const ctx = cv.getContext('2d');
    const draw = (k) => {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VID_W, VID_H);
      const im = imgs[k], sc = Math.min(VID_W / im.width, VID_H / im.height);
      ctx.drawImage(im, (VID_W - im.width * sc) / 2, (VID_H - im.height * sc) / 2, im.width * sc, im.height * sc);
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, VID_H - 90, VID_W, 90);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 38px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.direction = 'rtl';
      ctx.fillText(items[k].label, VID_W / 2, VID_H - 36);
    };
    draw(0);
    const total = items.length * perMs + HOLD_LAST_MS;
    const stream = cv.captureStream(VID_FPS);
    let actx = null, src = null;
    if (song) {
      actx = song.ctx; if (actx.state !== 'running') { try { await actx.resume(); } catch (e) { /* the tap that made it should have unlocked it */ } }
      const dest = actx.createMediaStreamDestination(), gain = actx.createGain();
      src = actx.createBufferSource(); src.buffer = song.buf; src.loop = true;                // a short song repeats; a long one is cut at the end of the video
      const now = actx.currentTime, end = now + total / 1000;
      gain.gain.setValueAtTime(1, now); gain.gain.setValueAtTime(1, Math.max(now, end - 1.5)); gain.gain.linearRampToValueAtTime(0, end);   // fade out over the last 1.5 s
      src.connect(gain); gain.connect(dest);                                                  // NOT to the speakers
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    }
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4000000 });
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    return new Promise((resolve, reject) => {
      rec.onerror = () => reject(new Error('record failed'));
      rec.onstop = () => { if (cancelled()) return reject(new Error('cancelled')); resolve({ blob: new Blob(chunks, { type: mime.split(';')[0] }), mime: mime.split(';')[0] }); };
      rec.start(250);
      if (src) src.start();
      const t0 = performance.now();
      const tick = setInterval(() => {
        const t = performance.now() - t0;
        if (cancelled() || t >= total) { clearInterval(tick); if (src) { try { src.stop(); } catch (e) { /* already stopped */ } }
          if (rec.state !== 'inactive') rec.stop(); return; }
        draw(Math.min(items.length - 1, Math.floor(t / perMs)));
        onProgress(Math.min(1, t / total));
      }, 1000 / VID_FPS);
    });
  }
  // Save it: the iOS share sheet ("Save Video" puts it in Photos) when files can be shared, else a normal download.
  async function saveVideo(blob, mime) {
    const ext = mime.includes('mp4') ? 'mp4' : 'webm', name = `75hard-progress.${ext}`;
    const file = new File([blob], name, { type: mime });
    if (root.navigator.canShare && root.navigator.canShare({ files: [file] })) {
      try { await root.navigator.share({ files: [file] }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return 'download';
  }

  function after(app) { drawPhotos(app); }

  function openMilestone(app, m) {
    const t = MILESTONE_TEXT[m.n];
    app.modal(`<div class="center"><h1 class="big-h">${t[0]}</h1><p>${t[1]}</p>
      <div class="btns"><button class="btn primary" data-act="milestoneOk" data-id="${m.id}">המשך</button></div></div>`, 'milestone');
  }

  function wire(app) {
    app.act('milestoneOk', (el) => { D.markCelebrated(app.state, el.dataset.id); app.commit(); app.closeModal(); });
    app.act('photoAll', () => { ui.all = !ui.all; drawPhotos(app); });
    app.act('cmpA', (el) => { ui.a = el.value; drawPhotos(app); });
    app.act('cmpB', (el) => { ui.b = el.value; drawPhotos(app); });
    app.act('viewPhoto', async (el) => {
      const k = el.dataset.key, u = await Photos.url(k);
      if (u) app.modal(`<h2>${app.esc(labelFor(app, k))}</h2><img class="full" src="${u}" alt=""><div class="btns"><button class="btn" data-act="closeModal">סגירה</button></div>`);
    });
    // ---- the progress "video": plays ONCE, stops on the last photo, then can be saved to the phone as a real video file ----
    let ss = null;                                                  // the open slideshow: { items, blob, mime, busy }
    const alive = () => app.modalKind === 'slideshow' && ss;
    const ssButtons = (html) => { const b = document.getElementById('ssBtns'); if (b) b.innerHTML = html; };
    const ssDone = () => ssButtons(`<button class="btn" data-act="ssReplay">נגן שוב</button>
      ${ss.blob ? '<button class="btn primary" data-act="ssSave">שמור בטלפון</button>' : ''}
      ${videoMime() ? `<button class="btn" data-act="ssSpeed">מהירות: ${ss.speed === 'calm' ? 'רגועה (יותר זמן לכל תמונה)' : 'מהירה'}</button>
        <label class="btn">${ss.song ? 'שיר: ' + app.esc(ss.song.name) + ' (החלפה)' : 'הוספת שיר מהטלפון'}<input type="file" accept="audio/*" data-change="ssSong" hidden></label>
        ${ss.song ? '<button class="btn" data-act="ssNoSong">בלי שיר</button>' : ''}
        <button class="btn ${ss.blob ? '' : 'primary'}" data-act="ssMake">${ss.blob ? 'הכן שוב עם ההגדרות' : 'הכן סרטון להורדה'}</button>` : ''}
      <button class="btn" data-act="closeModal">סגירה</button>`);
    function playOnce(app) {
      const { items } = ss;
      ssButtons('<button class="btn" data-act="closeModal">סגירה</button>');
      let i = 0;
      const step = () => {
        if (!alive()) { clearInterval(timer); return; }
        document.getElementById('ssImg').src = items[i].url;
        document.getElementById('ssLabel').textContent = items[i].label;
        if (i >= items.length - 1) { clearInterval(timer); ssDone(); return; }      // the last photo stays on screen
        i++;
      };
      const timer = setInterval(step, SPEEDS[ss.speed]);
      step();
    }
    app.act('slideshow', async () => {
      const run = app.state.run;
      const keys = (await Photos.keys()).sort().filter((k) => ui.all || (run && D.diffDays(run.startDate, k) >= 0));
      if (keys.length < 2) return;
      const got = await Promise.all(keys.map(async (k) => ({ url: await Photos.url(k), label: labelFor(app, k) })));
      const items = got.filter((x) => x.url);
      if (items.length < 2) return;
      app.modal(`<h2 id="ssLabel"></h2><img class="full" id="ssImg" alt=""><p class="note-l" id="ssMsg"></p><div class="btns" id="ssBtns"></div>`, 'slideshow');
      ss = { items, blob: null, mime: '', busy: false, speed: 'fast', song: null };
      playOnce(app);
    });
    app.act('ssReplay', () => { if (alive() && !ss.busy) { document.getElementById('ssMsg').textContent = ''; playOnce(app); } });
    // speed / song change the video, so a video already made is dropped
    app.act('ssSpeed', () => { if (!alive() || ss.busy) return; ss.speed = ss.speed === 'calm' ? 'fast' : 'calm'; ss.blob = null; document.getElementById('ssMsg').textContent = ''; playOnce(app); });
    app.act('ssNoSong', () => { if (!alive() || ss.busy) return; ss.song = null; ss.blob = null; ssDone(); });
    app.act('ssSong', async (el) => {
      const f = el.files && el.files[0];
      if (!alive() || ss.busy || !f) return;
      const msg = document.getElementById('ssMsg');
      try {
        const AC = root.AudioContext || root.webkitAudioContext;
        const ctx = ss.song ? ss.song.ctx : new AC();
        const buf = await ctx.decodeAudioData(await f.arrayBuffer());
        ss.song = { name: f.name.replace(/\.[^.]+$/, '').slice(0, 30), buf, ctx }; ss.blob = null;
        msg.textContent = `השיר נבחר (${Math.round(buf.duration)} שניות). לחצו "הכן סרטון".`;
      } catch (e) { msg.textContent = 'אי אפשר לקרוא את הקובץ הזה. נסו שיר אחר (mp3 או m4a).'; }
      if (alive()) ssDone();
    });
    app.act('ssMake', async () => {
      if (!alive() || ss.busy) return;
      ss.busy = true;
      const msg = document.getElementById('ssMsg');
      ssButtons('<button class="btn" data-act="closeModal">ביטול</button>');
      try {
        const out = await renderVideo(ss.items, (f) => { if (alive() && msg) msg.textContent = `מכינים את הסרטון... ${Math.round(f * 100)}% (השאירו את המסך דלוק)`; }, () => !alive(),
          { perMs: SPEEDS[ss.speed], song: ss.song });
        if (!alive()) return;
        ss.blob = out.blob; ss.mime = out.mime; msg.textContent = 'הסרטון מוכן. לחצו "שמור בטלפון".';
      } catch (e) {
        if (alive()) msg.textContent = 'אי אפשר להכין סרטון בדפדפן הזה.';
      }
      if (alive()) { ss.busy = false; ssDone(); }
    });
    app.act('ssSave', async () => {
      if (!alive() || !ss.blob) return;
      const how = await saveVideo(ss.blob, ss.mime);
      const msg = document.getElementById('ssMsg');
      if (msg) msg.textContent = how === 'shared' ? 'נשלח. בחרו "שמור סרטון" כדי לשמור בגלריה.' : how === 'download' ? 'הסרטון ירד לתיקיית ההורדות של הטלפון.' : '';
    });

    app.act('saveMeasure', () => {
      const ok = D.addMeasurement(app.state, document.getElementById('msDate').value,
        document.getElementById('msWeight').value, document.getElementById('msWaist').value);
      if (!ok) { app.toast('הזינו משקל או היקף מותן תקינים'); return; }
      app.commit(); app.render(); app.toast('המדידה נשמרה');
    });
    app.act('delMeasure', (el) => app.confirm({
      title: 'למחוק את המדידה?', body: app.esc(fmtShort(el.dataset.date)), ok: 'מחיקה', danger: true,
      onOk: () => { D.removeMeasurement(app.state, el.dataset.date); app.commit(); app.render(); }
    }));
  }

  root.Views = root.Views || {};
  root.Views.progress = { render, after, wire, openMilestone };
})(typeof globalThis !== 'undefined' ? globalThis : this);
