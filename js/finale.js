// The finale of the 75 days: what the whole run adds up to (pure, tested; state in, plain numbers out).
// It only looks at the 75 days of the CURRENT run (start date .. +74), so earlier attempts never leak in.
// Deliberately NOT here: "best streak" (it only means something after a restart; the view shows it only then).
(function (root) {
  'use strict';

  const D = root.Day, S = root.Stats, T = root.Training;
  const PAGES_PER_DAY = 10;                       // the reading rule: 10 pages of a non-fiction book
  const WORKOUT_MIN = D.WORKOUT_MIN;               // 45
  const BOTTLE_ML = 1500;                         // "bottles" used for the water comparison

  const minOfDay = (ms) => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };
  const top = (map, n, min) => [...map.entries()].filter(([, c]) => c >= (min || 1)).sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).slice(0, n).map(([name, count]) => ({ name, count }));
  const roundTo = (x, p) => Math.round(x * p) / p;

  // a custom home workout is logged as "אימון מותאם: <block names>": count them all as one kind of session
  const planName = (p) => (String(p).startsWith('אימון מותאם') ? 'אימון מותאם' : String(p));

  function summary(state) {
    const run = state.run;
    if (!run) return null;
    const keys = Array.from({ length: D.TOTAL_DAYS }, (_, i) => D.addDays(run.startDate, i));
    const lastKey = keys[keys.length - 1];
    const cutoffMin = state.settings.cutoffHour * 60;

    let waterMl = 0, waterFull = 0, readDays = 0, photoDays = 0, sessions = 0, outdoor = 0, workoutMin = 0, longest = 0, longestDay = null;
    let manualClose = 0, autoClose = 0, doubleDays = 0;
    const plans = new Map(), early = [], late = [], closes = [];

    keys.forEach((k) => {
      const d = state.days[k];
      let dayDone = 0;
      const dayStarts = [];
      if (d) {
        waterMl += d.waterMl || 0;
        if ((d.waterMl || 0) >= D.WATER_GOAL_ML) waterFull++;
        if (d.read) readDays++;
        if (d.photo) photoDays++;
        ['w1', 'w2'].forEach((id) => {
          const w = d[id];
          if (!w || !w.done) return;
          sessions++; dayDone++;
          if (w.outdoor) outdoor++;
          // durations are often not recorded (marked by hand / home plan): every finished workout is at least the 45 minutes the rules demand
          workoutMin += typeof w.min === 'number' ? Math.max(w.min, WORKOUT_MIN) : WORKOUT_MIN;
          if (typeof w.min === 'number' && w.min > longest) { longest = w.min; longestDay = k; }
          if (w.plan) plans.set(planName(w.plan), (plans.get(planName(w.plan)) || 0) + 1);
          if (Number.isFinite(w.startedAt)) dayStarts.push(minOfDay(w.startedAt));
        });
        if (dayDone === 2) doubleDays++;
        dayStarts.sort((a, b) => a - b);
        if (dayStarts.length === 2) { early.push(dayStarts[0]); late.push(dayStarts[1]); }       // a day with both start times: earlier and later session
        if (d.closed && d.closed.ok) {
          if (d.closed.auto) autoClose++;
          else if (Number.isFinite(d.closed.at)) { manualClose++; const m = minOfDay(d.closed.at); closes.push(m < cutoffMin ? m + 1440 : m); }   // after midnight = "late", not "early"
        }
      }
    });

    const w = S.workouts(state, lastKey);
    const catTop = w.cats.filter((c) => c.count).sort((a, b) => b.count - a.count)[0] || null;
    const dayTop = Math.max(...w.weekdays) > 0 ? w.weekdays.indexOf(Math.max(...w.weekdays)) : null;
    const weeksFull = w.weeks.filter((x) => !x.partial);
    const m = S.meals(state);
    const protein = m.protein[0] || null;
    const topItems = [].concat(...m.topByPart.map((p) => p.items)).sort((a, b) => b.count - a.count)[0] || null;

    // body: first vs last measurement during the run (a few days of slack after the end)
    const lim = D.addDays(lastKey, 3);
    const ms = (state.measurements || []).filter((x) => x.date >= run.startDate && x.date <= lim);
    const delta = (field) => {
      const a = ms.filter((x) => typeof x[field] === 'number');
      if (a.length < 2) return null;
      const first = a[0], last = a[a.length - 1];
      return { from: first[field], to: last[field], diff: roundTo(last[field] - first[field], 10), fromDate: first.date, toDate: last.date };
    };

    const prevBest = state.history.reduce((mx, h) => Math.max(mx, (h.dayNumber || 1) - 1), 0);
    const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null);

    return {
      startDate: run.startDate, endDate: lastKey,
      attempt: run.attempt, previousAttempts: state.history.length, previousBestDays: prevBest,
      sessions, workoutMin, workoutHours: roundTo(workoutMin / 60, 10), workoutDaysEquivalent: roundTo(workoutMin / 60 / 24, 10),
      doubleDays, outdoor, outdoorPct: sessions ? Math.round((outdoor / sessions) * 100) : 0,
      longest, longestDay,
      catTop, weekdayTop: dayTop, weeksFull: weeksFull.filter((x) => x.done >= T.TOTAL).length, weeksTotal: weeksFull.length,
      plansTop: top(plans, 3, 2), avgEarlyMin: avg(early), avgLateMin: avg(late),

      waterMl, waterLiters: roundTo(waterMl / 1000, 10), waterBottles: Math.round(waterMl / BOTTLE_ML), waterFull,
      readDays, pages: readDays * PAGES_PER_DAY, photoDays,
      meals: m, protein, topItem: topItem(topItems),
      manualClose, autoClose, avgCloseMin: closes.length ? avg(closes) % 1440 : null,
      weight: delta('weight'), waist: delta('waist')
    };
  }
  const topItem = (x) => (x ? { name: x.name, count: x.count } : null);

  root.Finale = { summary, PAGES_PER_DAY, BOTTLE_ML };
})(typeof globalThis !== 'undefined' ? globalThis : this);
