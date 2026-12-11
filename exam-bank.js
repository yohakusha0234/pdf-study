(() => {
  const element = name => document.getElementById('ex-' + name);
  const legacyKey = 'yohaku-aichi-v1';
  const archiveKey = 'yohaku-past-exams-v1';
  const aichiUrl = 'https://www.pref.aichi.jp/soshiki/jinji-syokuin/sikenmondai-reidai.html';
  const aichi = {
    id: 'aichi', source: '愛知県', exam: '教養試験（高卒程度）', kind: '公式例題',
    year: '年度非公表',
    pdf: 'https://www.pref.aichi.jp/uploaded/attachment/606236.pdf',
    sourceUrl: aichiUrl, keyUrl: aichiUrl,
    terms: 'https://www.pref.aichi.jp/site/userguide/menseki.html'
  };
  const examples = ['社会科学', '自然科学', '数的推理'].map((subject, index) => ({
    id: String(index), paper: aichi, number: index + 1, page: index + 1,
    answer: [3, 1, 2][index], subject
  }));
  const recordSets = new Map([[legacyKey, readRecords(legacyKey)], [archiveKey, readRecords(archiveKey)]]);
  const ratings = {
    '○': { label: '理解できた', color: '#34734b' },
    '△': { label: '自信がない', color: '#916a20' },
    '×': { label: '理解できない', color: '#a53e3e' }
  };
  const filters = [
    [element('year'), question => question.paper.year],
    [element('source-filter'), question => question.paper.source],
    [element('subject'), question => question.subject]
  ];
  let questions = examples;
  let visible = [];
  let position = 0;
  const minute = 60_000;
  const day = 24 * 60 * minute;
  const intervals = [1, 3, 7, 14, 30];
  const formatDate = new Intl.DateTimeFormat('ja-JP', {
    month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit'
  });
  let displayedId;
  let reviewQueue;
  let currentQuestion;
  let initialRecord;
  let hidePreviousAnswer = true;
  let solutions = {};

  function readRecords(key) {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      return saved && typeof saved === 'object' ? saved : {};
    } catch {
      return {};
    }
  }

  function recordKey(question) {
    return question.paper === aichi ? legacyKey : archiveKey;
  }

  function recordFor(question) {
    return recordSets.get(recordKey(question))[question.id];
  }

  function isAnswered(record) {
    return Number.isInteger(record?.answer) && record.answer >= 1 && record.answer <= 5;
  }

  function isWeak(question, record) {
    return isAnswered(record) &&
      (record.answer !== question.answer || record.rating === '△' || record.rating === '×');
  }

  function isDue(question, record, now) {
    if (!isAnswered(record)) return false;
    return Number.isFinite(record.dueAt) ? record.dueAt <= now : isWeak(question, record);
  }

  function solutionFor(question) {
    const solution = solutions[question.id];
    return solution?.answer === question.answer ? solution : undefined;
  }

  function matchesFilters(question, activeFilters = filters) {
    return activeFilters.every(([select, value]) => !select.value || value(question) === select.value) &&
      (!element('with-solutions').checked || Boolean(question.explanationUrl || solutionFor(question)));
  }

  function schedule(question, record, now) {
    const scheduled = Number.isFinite(initialRecord?.dueAt);
    const previousStage = Number.isInteger(initialRecord?.stage)
      ? Math.max(0, Math.min(intervals.length - 1, initialRecord.stage)) : 0;
    const early = scheduled && initialRecord.dueAt > now;

    if (record.answer !== question.answer || record.rating === '×') {
      return { dueAt: now + 10 * minute, stage: 0 };
    }
    if (record.rating !== '○') {
      return { dueAt: early ? Math.min(initialRecord.dueAt, now + day) : now + day, stage: 0 };
    }
    if (early) return { dueAt: initialRecord.dueAt, stage: previousStage };
    const previousSuccess = scheduled && initialRecord.answer === question.answer && initialRecord.rating === '○';
    const stage = previousSuccess ? Math.min(intervals.length - 1, previousStage + 1) : 0;
    return { dueAt: now + intervals[stage] * day, stage };
  }

  function save(question, fields) {
    const key = recordKey(question);
    const records = recordSets.get(key);
    const now = Date.now();
    const previouslyAnswered = isAnswered(records[question.id]);
    const record = { ...records[question.id], ...fields };
    records[question.id] = { ...record, ...schedule(question, record, now) };
    hidePreviousAnswer = false;
    try {
      localStorage.setItem(key, JSON.stringify(records));
      element('save').textContent = '学習記録を保存しました';
    } catch {
      element('save').textContent = '学習記録を保存できませんでした';
    }
    if (Object.hasOwn(fields, 'answer')) window.studyDashboard?.recordAnswer(question.id, previouslyAnswered, now);
    render();
  }

  function resetQueue() {
    position = 0;
    currentQuestion = undefined;
    const weakOnly = element('review').checked;
    const dueOnly = element('due').checked;
    const now = Date.now();
    reviewQueue = weakOnly || dueOnly ? questions.filter(question => {
      if (!matchesFilters(question)) return false;
      const record = recordFor(question);
      return (!weakOnly || isWeak(question, record)) && (!dueOnly || isDue(question, record, now));
    }) : undefined;
    element('restart').hidden = !reviewQueue;
    render();
  }

  function renderOverview() {
    const groups = new Map();
    const now = Date.now();
    const sourceFilters = filters.slice(0, 2);
    const total = { questions: 0, answered: 0, correct: 0, weak: 0, due: 0 };
    for (const question of questions) {
      if (!matchesFilters(question, sourceFilters)) continue;
      if (!groups.has(question.subject)) {
        groups.set(question.subject, { questions: 0, answered: 0, correct: 0, weak: 0, due: 0 });
      }
      const record = recordFor(question);
      for (const counts of [groups.get(question.subject), total]) {
        counts.questions++;
        counts.answered += Number(isAnswered(record));
        counts.correct += Number(record?.answer === question.answer);
        counts.weak += Number(isWeak(question, record));
        counts.due += Number(isDue(question, record, now));
      }
    }
    element('overview').textContent = '分野別の学習進捗 ／ 解答 ' + total.answered + ' / ' +
      total.questions + '問 ／ 復習期限 ' + total.due + '問';
    if (!element('subject-progress').parentElement.open) return;
    const items = [...groups].sort(([left], [right]) => left.localeCompare(right, 'ja')).map(([subject, counts]) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      const description = document.createElement('small');
      button.type = 'button';
      button.textContent = subject;
      description.textContent = '解答 ' + counts.answered + '/' + counts.questions +
        ' ／ 正解 ' + counts.correct + ' ／ 苦手 ' + counts.weak + ' ／ 復習期限 ' + counts.due;
      button.append(description);
      button.onclick = () => {
        element('subject').value = subject;
        resetQueue();
        element('subject').focus();
      };
      item.append(button);
      return item;
    });
    element('subject-progress').replaceChildren(...items);
  }

  function refreshFilters() {
    for (const [select, value] of filters) {
      const current = select.value;
      const options = [...new Set(questions.map(value))].sort((a, b) => a.localeCompare(b, 'ja', { numeric: true }));
      select.replaceChildren(new Option('すべて', ''), ...options.map(label => new Option(label, label)));
      if (options.includes(current)) select.value = current;
    }
  }

  function updateMaterial(question) {
    if (displayedId === question.id) return;
    displayedId = question.id;
    const { paper, page, number, subject } = question;
    const isExample = paper === aichi;
    const url = paper.pdf + '#page=' + page;
    element('title').textContent = '第' + number + '問 ' + subject;
    element('meta').textContent = [paper.source, paper.year, paper.exam, paper.kind].join(' ／ ');
    element('link').href = url;
    element('source').href = paper.sourceUrl;
    element('source').textContent = '出典：' + paper.source + '公式サイト';
    element('terms').href = paper.terms;
    element('attribution').textContent = isExample ? '' : '（原本から設問範囲を切り出し）';
    element('embed').hidden = !isExample;
    element('image-error').hidden = true;
    element('images').replaceChildren();
    if (isExample) {
      element('pdf').src = url;
      return;
    }
    element('pdf').removeAttribute('src');
    for (const [index, src] of question.images.entries()) {
      const image = document.createElement('img');
      image.alt = '第' + number + '問の問題文・選択肢（' + (index + 1) + '/' + question.images.length + '）';
      image.addEventListener('error', () => {
        if (image.isConnected) element('image-error').hidden = false;
      });
      image.src = src;
      element('images').append(image);
    }
  }

  function updateExplanation(question, answered) {
    const panel = element('solution');
    const official = element('explanation-link');
    const key = element('answer-key');
    const sources = element('solution-sources');
    const solution = answered ? solutionFor(question) : undefined;
    panel.hidden = !solution;
    key.hidden = !answered;
    official.hidden = !answered || !question.explanationUrl;
    element('explanation').hidden = !answered;
    element('explanation-missing').hidden = Boolean(solution || question.explanationUrl);
    if (answered) key.href = question.paper.keyUrl;
    else key.removeAttribute('href');
    if (!official.hidden) official.href = question.explanationUrl;
    else official.removeAttribute('href');
    if (!solution) {
      panel.open = false;
      element('solution-idea').textContent = '';
      element('solution-steps').replaceChildren();
      element('solution-check').textContent = '';
      sources.replaceChildren();
      sources.hidden = true;
      return;
    }

    element('solution-idea').textContent = solution.idea;
    element('solution-steps').replaceChildren(...solution.steps.map(step => {
      const item = document.createElement('li');
      item.textContent = step.text;
      for (const expression of step.equations || []) {
        const equation = document.createElement('span');
        equation.className = 'solution-equation';
        equation.textContent = expression;
        item.append(equation);
      }
      return item;
    }));
    element('solution-check').textContent = solution.check;
    sources.replaceChildren(...(solution.sources || []).map(({ label, url }) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = label;
      item.append(link);
      return item;
    }));
    sources.hidden = !sources.childElementCount;
  }

  function updateAnswers(question) {
    const saved = recordFor(question);
    const record = hidePreviousAnswer || !isAnswered(saved) ? undefined : saved;
    const correct = record?.answer === question.answer;
    const result = element('result');
    result.classList.toggle('has-answer', Boolean(record));
    result.style.color = correct ? '#34734b' : '#a53e3e';
    result.textContent = record
      ? (correct ? '○ 正解！' : '× 不正解') + ' ／ 公式正答：' + question.answer + ' ／ 理解度：' + (record.rating || '未記録')
      : '';
    updateExplanation(question, Boolean(record));
    element('schedule').textContent = !record ? '' : Number.isFinite(record.dueAt)
      ? (record.dueAt <= Date.now() ? '復習期限に達しています' : '次の復習 ' + formatDate.format(record.dueAt))
      : '';
    element('options').replaceChildren();
    element('rating').replaceChildren();
    for (let answer = 1; answer <= 5; answer++) {
      const button = document.createElement('button');
      const selected = record?.answer === answer;
      button.textContent = answer;
      button.setAttribute('aria-pressed', String(selected));
      if (selected) {
        const color = correct ? '#34734b' : '#a53e3e';
        button.style.background = color;
        button.style.outline = '3px solid ' + color;
        button.style.outlineOffset = '3px';
      }
      button.onclick = () => save(question, { answer });
      element('options').append(button);
    }
    if (!record) return;
    for (const [rating, { label, color }] of Object.entries(ratings)) {
      const button = document.createElement('button');
      const selected = record.rating === rating;
      button.textContent = rating + ' ' + label + (selected ? ' ✓' : '');
      button.setAttribute('aria-pressed', String(selected));
      button.style.background = selected ? color : '#e8ebe6';
      button.style.color = selected ? 'white' : '#383F39';
      if (selected) button.style.fontWeight = '700';
      button.onclick = () => save(question, { rating });
      element('rating').append(button);
    }
  }

  function render() {
    window.studyDashboard?.setCoverage(
      questions.filter(question => isAnswered(recordFor(question))).length,
      questions.length
    );
    renderOverview();
    const matches = reviewQueue || questions.filter(question => matchesFilters(question));
    const picker = element('question');
    if (visible.length !== matches.length || matches.some((question, index) => question !== visible[index])) {
      picker.replaceChildren(...matches.map(question => new Option(
        [question.paper.year, question.paper.exam, '第' + question.number + '問', question.subject].join(' ／ '),
        question.id
      )));
    }
    visible = matches;
    position = Math.max(0, Math.min(position, visible.length - 1));
    const question = visible[position];
    element('progress').textContent = question
      ? (position + 1) + ' / ' + visible.length + '問'
      : reviewQueue ? '復習対象なし' : '条件に合う問題がありません';
    element('content').hidden = !question;
    element('prev').disabled = position === 0;
    element('next').disabled = position >= visible.length - 1;
    if (!question) return;
    if (currentQuestion !== question) {
      currentQuestion = question;
      initialRecord = recordFor(question);
      hidePreviousAnswer = true;
    }
    picker.value = question.id;
    updateMaterial(question);
    updateAnswers(question);
  }

  for (const control of [...filters.map(([select]) => select), element('review'), element('due'), element('with-solutions')]) {
    control.onchange = resetQueue;
  }
  element('restart').onclick = resetQueue;
  element('subject-progress').parentElement.addEventListener('toggle', renderOverview);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') renderOverview();
  });
  element('question').onchange = () => {
    position = element('question').selectedIndex;
    render();
  };
  element('prev').onclick = () => { position--; render(); };
  element('next').onclick = () => { position++; render(); };

  refreshFilters();
  render();
  function updateCount() {
    const archiveCount = questions.length - examples.length;
    const explanationCount = questions.filter(question => solutionFor(question) || question.explanationUrl).length;
    element('count').textContent = '過去問 ' + archiveCount + '問 ／ 公式例題 ' + examples.length +
      '問 ／ 解説つき ' + explanationCount + '問';
  }

  let catalogReady = false;
  fetch('exam-materials/solutions.json').then(response => {
    if (!response.ok) throw new Error('解説データを取得できませんでした');
    return response.json();
  }).then(entries => {
    solutions = entries;
    if (catalogReady) updateCount();
    if (reviewQueue && element('with-solutions').checked) resetQueue();
    else render();
  }).catch(() => {
    const filter = element('with-solutions');
    const wasChecked = filter.checked;
    filter.checked = false;
    filter.disabled = true;
    filter.parentElement.title = '解説を読み込めませんでした';
    if (wasChecked) resetQueue();
  });

  fetch('exam-materials/catalog.json').then(response => {
    if (!response.ok) throw new Error('教材データを取得できませんでした');
    return response.json();
  }).then(papers => {
    const archive = papers.flatMap(({ questions: entries, ...paper }) => entries.map(entry => ({
      ...entry, paper, id: paper.id + '-' + entry.number
    })));
    questions = [...examples, ...archive];
    catalogReady = true;
    updateCount();
    refreshFilters();
    if (reviewQueue) resetQueue();
    else render();
  }).catch(() => {
    element('count').textContent = '過去問を読み込めませんでした。公式例題3問を表示しています。';
  });
})();
