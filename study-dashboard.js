(() => {
  const get = id => document.getElementById('study-' + id);
  const settingsKey = 'yohaku-study-goals-v1';
  const logPrefix = 'yohaku-study-day-v1:';
  const millisecondsPerDay = 86400000;
  const weekdayNames = ['日', '月', '火', '水', '木', '金', '土'];
  const defaults = { daily: 10, exam: '', review: 7, weekdays: Array(7).fill(null) };
  const log = new Map();
  let settings = defaults;
  let coverage = { learned: 0, total: 0 };
  let lastRenderedDay;

  function civilDay(date) {
    return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / millisecondsPerDay);
  }

  function dayKey(day) {
    return new Date(day * millisecondsPerDay).toISOString().slice(0, 10);
  }

  function parseDay(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const day = Date.parse(value + 'T00:00:00Z') / millisecondsPerDay;
    return Number.isInteger(day) && dayKey(day) === value ? day : null;
  }

  function weekday(day) {
    return new Date(day * millisecondsPerDay).getUTCDay();
  }

  function goal(day) {
    return settings.weekdays[weekday(day)] ?? settings.daily;
  }

  function loadSettings() {
    try {
      const stored = JSON.parse(localStorage.getItem(settingsKey));
      if (stored && Number.isInteger(stored.daily) && stored.daily >= 0 &&
          Number.isInteger(stored.review) && stored.review >= 0 &&
          Array.isArray(stored.weekdays) && stored.weekdays.length === 7 &&
          stored.weekdays.every(value => value === null || (Number.isInteger(value) && value >= 0))) {
        return { ...stored, exam: parseDay(stored.exam) === null ? '' : stored.exam };
      }
    } catch {}
    return defaults;
  }

  function ingest(key, value) {
    const day = parseDay(key.slice(logPrefix.length, logPrefix.length + 10));
    const id = key.slice(logPrefix.length + 11);
    if (day === null || !id) return;
    if (!log.has(day)) log.set(day, new Map());
    const entries = log.get(day);
    if (value === 'new' || value === 'review') entries.set(id, value);
    else entries.delete(id);
    if (!entries.size) log.delete(day);
  }

  function loadLog() {
    log.clear();
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith(logPrefix)) ingest(key, localStorage.getItem(key));
      }
    } catch {}
  }

  function count(from, to) {
    let fresh = 0;
    let review = 0;
    for (const [day, entries] of log) {
      if (day < from || day > to) continue;
      for (const kind of entries.values()) {
        if (kind === 'new') fresh++;
        else review++;
      }
    }
    return { fresh, review, total: fresh + review };
  }

  function activeDays(start, length) {
    const activePerWeek = weekdayNames.filter((_, i) => (settings.weekdays[i] ?? settings.daily) > 0).length;
    let active = Math.floor(length / 7) * activePerWeek;
    for (let i = 0; i < length % 7; i++) if (goal(start + i) > 0) active++;
    return active;
  }

  function renderPlan(today) {
    const examDay = parseDay(settings.exam);
    const left = examDay === null ? null : examDay - today;
    const unseen = Math.max(0, coverage.total - coverage.learned);
    get('countdown').textContent = left === null ? '未設定' : left === 0 ? '今日' : left < 0 ? '終了' : left + '日';
    if (left === null) {
      get('recommendation').textContent = '試験日を設定すると、新規問題の目安が表示されます。';
      return;
    }
    if (!unseen) {
      get('recommendation').textContent = '未学習0問。復習に時間を使えます。';
      return;
    }
    if (left <= 0) {
      get('recommendation').textContent = '未学習 ' + unseen + '問。新しい試験日に合わせて目安を再計算できます。';
      return;
    }
    const reserved = Math.min(settings.review, Math.max(0, left - 1));
    const days = activeDays(today, left - reserved);
    if (!days) {
      get('recommendation').textContent = '未学習 ' + unseen + '問。復習期間または曜日別の休みを調整すると、新規問題の目安が出ます。';
      return;
    }
    get('recommendation').textContent = '新規の目安 ' + Math.ceil(unseen / days) +
      '問 / 学習日（未学習 ' + unseen + '問、学習日 ' + days + '日、復習期間 ' + reserved + '日）';
  }

  function renderChart(today) {
    const days = Array.from({ length: 7 }, (_, i) => today - 6 + i);
    const max = Math.max(1, ...days.map(day => log.get(day)?.size ?? 0));
    get('chart').replaceChildren(...days.map(day => {
      const item = document.createElement('li');
      const bar = document.createElement('div');
      const label = document.createElement('div');
      const total = log.get(day)?.size ?? 0;
      bar.className = 'study-bar';
      bar.style.setProperty('--bar', (100 * total / max) + '%');
      const amount = document.createElement('span');
      amount.textContent = total ? total : '';
      bar.append(amount);
      label.textContent = Number(dayKey(day).slice(5, 7)) + '/' + Number(dayKey(day).slice(8));
      item.setAttribute('aria-label', label.textContent + '、' + total + '問');
      item.append(bar, label);
      return item;
    }));
  }

  function describe(stats) {
    return stats.total + '問（新規 ' + stats.fresh + '、復習 ' + stats.review + '）';
  }

  function render() {
    const today = civilDay(new Date());
    lastRenderedDay = today;
    const total = count(today, today);
    const target = goal(today);
    const achieved = target > 0 && total.total >= target;
    const percent = target ? Math.round(total.total * 100 / target) : 0;
    get('ring').style.setProperty('--progress', Math.min(100, percent) + '%');
    get('ring').setAttribute('aria-valuenow', String(Math.min(100, percent)));
    get('ring').setAttribute('aria-valuetext', target ? total.total + '問 / ' + target + '問' : '今日は目標なし');
    get('percent').textContent = target ? percent + '%' : '休み';
    get('target').textContent = target ? target + '問' : '設定なし';
    get('today').textContent = describe(total);
    get('remaining').textContent = target ? Math.max(0, target - total.total) + '問' : '—';
    get('achieved').hidden = !achieved;
    get('week').textContent = describe(count(today - 6, today));
    const monthStart = parseDay(dayKey(today).slice(0, 7) + '-01');
    get('month').textContent = describe(count(monthStart, today));
    get('lifetime').textContent = coverage.learned + '問';
    get('attempts').textContent = describe(count(-Infinity, today));
    get('coverage').textContent = coverage.total
      ? Math.round(coverage.learned / coverage.total * 100) + '%（' + coverage.learned + '/' + coverage.total + '問）' : '—';
    let streak = 0;
    let day = log.has(today) ? today : today - 1;
    while (log.has(day--)) streak++;
    get('streak').textContent = streak + '日';
    renderPlan(today);
    if (get('history').open) renderChart(today);
  }

  const weekdays = weekdayNames.map((name, index) => {
    const label = document.createElement('label');
    label.textContent = name + '曜';
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.step = '1';
    input.inputMode = 'numeric';
    input.placeholder = '共通';
    input.id = 'study-weekday-' + index;
    label.append(input);
    get('weekday-inputs').append(label);
    return input;
  });

  function fillForm() {
    get('daily').value = settings.daily;
    get('exam').value = settings.exam;
    get('review').value = settings.review;
    weekdays.forEach((input, i) => { input.value = settings.weekdays[i] ?? ''; });
  }

  get('form').addEventListener('submit', event => {
    event.preventDefault();
    settings = {
      daily: Number(get('daily').value),
      exam: get('exam').value,
      review: Number(get('review').value),
      weekdays: weekdays.map(input => input.value === '' ? null : Number(input.value))
    };
    try {
      localStorage.setItem(settingsKey, JSON.stringify(settings));
      get('status').textContent = '目標を保存しました。';
    } catch {
      get('status').textContent = 'このブラウザーでは目標を保存できませんでした。';
    }
    render();
  });
  get('history').addEventListener('toggle', () => {
    if (get('history').open) renderChart(civilDay(new Date()));
  });
  window.addEventListener('storage', event => {
    if (event.key === settingsKey || event.key === null) {
      settings = loadSettings();
      fillForm();
    }
    if (event.key === null) loadLog();
    else if (event.key.startsWith(logPrefix)) ingest(event.key, event.newValue);
    else if (event.key !== settingsKey) return;
    render();
  });
  function refreshDate() {
    if (civilDay(new Date()) !== lastRenderedDay) render();
  }
  document.addEventListener('visibilitychange', refreshDate);
  window.setInterval(refreshDate, 30000);

  settings = loadSettings();
  loadLog();
  fillForm();
  render();

  window.studyDashboard = {
    recordAnswer(id, previouslyAnswered, now) {
      const day = civilDay(new Date(now));
      if (log.get(day)?.has(id)) return;
      const key = logPrefix + dayKey(day) + ':' + id;
      const kind = previouslyAnswered ? 'review' : 'new';
      try {
        const saved = localStorage.getItem(key);
        if (!saved) localStorage.setItem(key, kind);
        ingest(key, saved || kind);
      } catch {
        ingest(key, kind);
        get('status').textContent = '学習実績をこのブラウザーに保存できませんでした。';
      }
      render();
    },
    setCoverage(learned, total) {
      if (coverage.learned === learned && coverage.total === total) return;
      coverage = { learned, total };
      render();
    }
  };
})();
