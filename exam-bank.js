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
  let displayedId;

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

  function save(question, fields) {
    const key = recordKey(question);
    const records = recordSets.get(key);
    records[question.id] = { ...records[question.id], ...fields };
    try {
      localStorage.setItem(key, JSON.stringify(records));
      element('save').textContent = '学習記録を保存しました';
    } catch {
      element('save').textContent = '学習記録を保存できませんでした';
    }
    render();
  }

  function filteredQuestions() {
    return questions.filter(question => {
      if (!filters.every(([select, value]) => !select.value || value(question) === select.value)) return false;
      if (!element('review').checked) return true;
      const record = recordSets.get(recordKey(question))[question.id];
      return record && (record.answer !== question.answer || ['△', '×'].includes(record.rating));
    });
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
    element('answer-key').href = paper.keyUrl;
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

  function updateAnswers(question) {
    const record = recordSets.get(recordKey(question))[question.id];
    const correct = record?.answer === question.answer;
    const result = element('result');
    result.classList.toggle('has-answer', Boolean(record));
    result.style.color = correct ? '#34734b' : '#a53e3e';
    result.textContent = record
      ? (correct ? '○ 正解！' : '× 不正解') + ' ／ 公式正答：' + question.answer + ' ／ 理解度：' + (record.rating || '未記録')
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
    const matches = filteredQuestions();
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
      : element('review').checked ? '復習対象なし' : '条件に合う問題がありません';
    element('content').hidden = !question;
    element('prev').disabled = position === 0;
    element('next').disabled = position >= visible.length - 1;
    if (!question) return;
    picker.value = question.id;
    updateMaterial(question);
    updateAnswers(question);
  }

  for (const control of [...filters.map(([select]) => select), element('review')]) {
    control.onchange = () => {
      position = 0;
      render();
    };
  }
  element('question').onchange = () => {
    position = element('question').selectedIndex;
    render();
  };
  element('prev').onclick = () => { position--; render(); };
  element('next').onclick = () => { position++; render(); };

  refreshFilters();
  render();
  fetch('exam-materials/catalog.json').then(response => {
    if (!response.ok) throw new Error('教材データを取得できませんでした');
    return response.json();
  }).then(papers => {
    const archive = papers.flatMap(({ questions: entries, ...paper }) => entries.map(entry => ({
      ...entry, paper, id: paper.id + '-' + entry.number
    })));
    questions = [...examples, ...archive];
    element('count').textContent = '過去問 ' + archive.length + '問 ／ 公式例題 ' + examples.length + '問';
    refreshFilters();
    render();
  }).catch(() => {
    element('count').textContent = '過去問を読み込めませんでした。公式例題3問を表示しています。';
  });
})();
