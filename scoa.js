const $ = id => document.getElementById(id);
const groups = {
  'SCOA-A': ['言語', '数理', '論理', '常識', '英語'],
  'SCOA-C': ['照合', '分類', '言語', '計算', '読図', '記憶']
};
const skill = {
  国語: '言語', 数学: '数理', 数的推理: '数理', 資料解釈: '数理',
  判断推理: '論理', 空間把握: '論理', 人文科学: '常識',
  社会科学: '常識', 自然科学: '常識', 情報: '常識', 英語: '英語'
};
const storageKey = 'yohaku-scoa-v1';
let data = { imported: [], stats: {}, run: null };
try { data = JSON.parse(localStorage.getItem(storageKey)) ?? data; }
catch { $('status').textContent = '保存済み記録を読み込めませんでした。'; }

function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(data)); return true; }
  catch { $('status').textContent = '端末に保存できません。空き容量やブラウザの設定を確認してください。'; return false; }
}
const load = path => fetch(path).then(response => {
  if (!response.ok) throw new Error(path);
  return response.json();
});
const [catalog, solutions] = await Promise.all([
  load('exam-materials/catalog.json').catch(() => {
    $('status').textContent = '既存教材の読み込みに失敗しました。再読み込みしてください。';
    return [];
  }),
  load('exam-materials/solutions.json').catch(() => ({}))
]);
const publicQuestions = catalog.flatMap(paper => paper.questions.filter(q => skill[q.subject]).map(q => ({
  id: paper.id + '-' + q.number,
  type: 'SCOA-A', subject: skill[q.subject], images: q.images,
  source: [paper.source, paper.year, paper.exam, 'No. ' + q.number].join(' '),
  url: paper.sourceUrl, answer: q.answer - 1,
  choices: ['1', '2', '3', '4', '5'],
  aiExplanation: true,
  explanation: solutions[paper.id + '-' + q.number]?.steps?.map(s => s.text).join('\n')
})));
const bank = () => [...publicQuestions, ...data.imported];
const selectedBank = () => bank().filter(q => q.type === $('type').value);
const weak = q => {
  const stat = data.stats[q.id];
  return stat && (!stat.lastCorrect || stat.correct / stat.attempts < 0.7);
};
function drawControls() {
  const type = $('type').value;
  const pool = selectedBank();
  const previous = $('subject').value;
  $('subject').replaceChildren(new Option('すべて', ''), ...groups[type].map(s => new Option(s)));
  if (groups[type].includes(previous)) $('subject').value = previous;
  $('description').textContent = type === 'SCOA-A'
    ? '既存の公務員試験問題を5分野に分類したペース練習です。120問・60分では各分野24問を出題します。'
    : '照合・分類・言語・計算・読図・記憶の練習です。利用許諾のあるSCOA-C教材を読み込むと開始できます。';
  $('external-a').hidden = type !== 'SCOA-A';
  $('external-c').hidden = type !== 'SCOA-C';
  const filtered = pool.filter(q => !$('subject').value || q.subject === $('subject').value);
  const busy = Boolean(data.run);
  $('mock').hidden = type !== 'SCOA-A';
  $('mock').disabled = busy || !groups[type].every(s => pool.filter(q => q.subject === s && q.choices.length === 5).length >= 24);
  $('practice').disabled = busy || !filtered.length;
  $('paced').disabled = busy || !filtered.length;
  $('review').disabled = busy || !filtered.some(weak);
  $('import').disabled = busy;
  const totals = filtered.reduce((sum, q) => {
    const stat = data.stats[q.id];
    if (stat) {
      sum.attempts += stat.attempts;
      sum.correct += stat.correct;
      sum.ms += stat.ms;
    }
    return sum;
  }, { attempts: 0, correct: 0, ms: 0 });
  $('stats').textContent = filtered.length + '問・苦手 ' + filtered.filter(weak).length + '問' +
    (totals.attempts ? '・正答率 ' + Math.round(totals.correct / totals.attempts * 100) +
      '%・平均 ' + (totals.ms / totals.attempts / 1000).toFixed(1) + '秒' : '');
  return filtered;
}

function shuffled(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
let currentQuestions = [];
let enteredAt = Date.now();
function begin(mode) {
  if (data.run) return;
  const filtered = drawControls();
  const pool = selectedBank();
  currentQuestions = mode === 'mock'
    ? groups['SCOA-A'].flatMap(s => shuffled(pool.filter(q => q.subject === s && q.choices.length === 5)).slice(0, 24))
    : shuffled(mode === 'review' ? filtered.filter(weak) : filtered);
  if (!currentQuestions.length || (mode === 'mock' && currentQuestions.length !== 120)) return;
  data.run = {
    ids: currentQuestions.map(q => q.id), at: 0, picks: {}, times: {},
    deadline: mode === 'mock' ? Date.now() + 3600000 : null
  };
  if (mode === 'paced') data.run.questionDeadlines = {};
  enteredAt = Date.now();
  $('result').hidden = true;
  save();
  drawControls();
  drawQuestion();
  $('session').scrollIntoView();
}
function timeOnQuestion(run) {
  const q = currentQuestions[run.at];
  const now = Date.now();
  if (run.questionDeadlines && Object.hasOwn(run.picks, q.id)) {
    enteredAt = now;
    return;
  }
  const elapsed = Math.max(0, Math.min(now, run.deadline ?? now) - enteredAt);
  run.times[q.id] = (run.times[q.id] ?? 0) + elapsed;
  enteredAt = now;
}
function feedback(q, pick) {
  return (pick === q.answer ? '正解。' : '正答は ' + q.choices[q.answer] + '。') +
    (q.explanation ? '\n' + (q.aiExplanation ? 'AI作成・検証済みの解説\n' : '') + q.explanation : '');
}
function drawPrompt(q, source, question) {
  source.textContent = '出典 ';
  if (q.url) {
    const link = document.createElement('a');
    link.href = q.url;
    link.textContent = q.source;
    source.append(link);
  } else source.append(q.source);
  question.textContent = q.prompt ?? '';
  for (const src of q.images ?? []) {
    const image = document.createElement('img');
    image.src = src;
    image.alt = q.source + 'の問題と選択肢';
    question.append(image);
  }
}
function drawQuestion() {
  const run = data.run;
  $('session').hidden = !run;
  if (!run) return;
  const q = currentQuestions[run.at];
  if (run.questionDeadlines && !Object.hasOwn(run.questionDeadlines, q.id)) {
    run.questionDeadlines[q.id] = Date.now() + 30000;
    save();
  }
  if (tick()) return;
  $('position').textContent = (run.at + 1) + ' / ' + currentQuestions.length + ' · ' + q.subject;
  drawPrompt(q, $('source'), $('question'));
  $('feedback').textContent = run.deadline === null && Object.hasOwn(run.picks, q.id)
    ? (run.picks[q.id] === -1 ? '時間切れ。' : '') + feedback(q, run.picks[q.id]) : '';
  $('choices').replaceChildren(...q.choices.map((label, index) => {
    const button = document.createElement('button');
    button.textContent = label;
    button.setAttribute('aria-pressed', String(index === run.picks[q.id]));
    button.disabled = run.deadline === null && Object.hasOwn(run.picks, q.id);
    button.onclick = () => {
      if (tick()) return;
      timeOnQuestion(run);
      run.picks[q.id] = index;
      save();
      drawQuestion();
    };
    return button;
  }));
  $('previous').disabled = run.at === 0;
  $('next').disabled = run.at === currentQuestions.length - 1;
}
function move(direction) {
  const run = data.run;
  if (!run || tick()) return;
  timeOnQuestion(run);
  run.at += direction;
  save();
  drawQuestion();
  $('session').scrollIntoView();
}
function finish(expired = false) {
  const run = data.run;
  if (!run) return;
  timeOnQuestion(run);
  const bySubject = new Map();
  let answered = 0;
  let correct = 0;
  let totalMs = 0;
  for (const q of currentQuestions) {
    const pick = run.picks[q.id];
    const submitted = pick !== undefined && pick !== -1;
    const right = submitted && pick === q.answer;
    const stat = data.stats[q.id] ?? { attempts: 0, correct: 0, ms: 0 };
    if (submitted || pick === -1 || run.deadline !== null) {
      const ms = run.times[q.id] ?? 0;
      stat.attempts += 1;
      stat.correct += Number(right);
      stat.ms += ms;
      stat.lastCorrect = right;
      data.stats[q.id] = stat;
      totalMs += submitted ? ms : 0;
    }
    answered += Number(submitted);
    correct += Number(right);
    const row = bySubject.get(q.subject) ?? { total: 0, correct: 0, answered: 0 };
    row.total += 1;
    row.correct += Number(right);
    row.answered += Number(submitted || pick === -1);
    bySubject.set(q.subject, row);
  }
  const timedOut = Object.values(run.picks).filter(pick => pick === -1).length;
  const total = run.deadline === null ? answered + timedOut : currentQuestions.length;
  $('summary').textContent = (expired ? '時間切れ。' : '') + '正答 ' + correct + ' / ' + total +
    '（' + (total ? Math.round(correct / total * 100) : 0) + '%）・未回答 ' +
    (currentQuestions.length - answered) + '問' + (timedOut ? '（時間切れ ' + timedOut + '問）' : '') + '・回答済み平均 ' + (answered ? (totalMs / answered / 1000).toFixed(1) : '—') + '秒';
  $('breakdown').replaceChildren(...[...bySubject].map(([subject, row]) => {
    const li = document.createElement('li');
    li.textContent = subject + '：' + row.correct + ' / ' + (run.deadline === null ? row.answered : row.total) + '問';
    return li;
  }));
  data.result = {
    summary: $('summary').textContent,
    subjects: [...$('breakdown').children].map(item => item.textContent),
    missed: currentQuestions.flatMap((q, index) => {
      const pick = run.picks[q.id];
      if (pick === q.answer || (pick === undefined && run.deadline === null)) return [];
      return [{ id: q.id, index, pick }];
    })
  };
  data.run = null;
  currentQuestions = [];
  save();
  drawControls();
  drawQuestion();
  drawResult();
  $('result').scrollIntoView();
}
function drawResult() {
  if (!data.result || data.run) return;
  $('summary').textContent = data.result.summary;
  $('breakdown').replaceChildren(...data.result.subjects.map(subject => {
    const item = document.createElement('li');
    item.textContent = subject;
    return item;
  }));
  const lookup = new Map(bank().map(q => [q.id, q]));
  $('missed').replaceChildren(...data.result.missed.flatMap(({ id, index, pick }) => {
    const q = lookup.get(id);
    if (!q) return [];
    const detail = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = (index + 1) + '問目 · ' + q.subject + ' · ' + (pick === -1 ? '時間切れ' : pick === undefined ? '未回答' : '不正解');
    detail.append(summary);
    detail.addEventListener('toggle', () => {
      if (!detail.open || detail.childElementCount > 1) return;
      const source = document.createElement('p');
      const question = document.createElement('div');
      const answer = document.createElement('p');
      question.className = 'review-question';
      answer.className = 'review-answer';
      drawPrompt(q, source, question);
      const choices = document.createElement('ol');
      if (q.prompt) {
        for (const label of q.choices) {
          const item = document.createElement('li');
          item.textContent = label;
          choices.append(item);
        }
      }
      answer.textContent = (pick === undefined || pick === -1 ? '' : 'あなたの回答：' + q.choices[pick] + '\n') + feedback(q, pick);
      detail.append(source, question);
      if (choices.childElementCount) detail.append(choices);
      detail.append(answer);
    });
    return [detail];
  }));
  $('result').hidden = false;
}
function tick() {
  const run = data.run;
  const q = currentQuestions[run?.at];
  const questionDeadline = q && !Object.hasOwn(run.picks, q.id) ? run.questionDeadlines?.[q.id] : null;
  const deadline = run?.deadline ?? questionDeadline;
  if (!deadline) { $('clock').textContent = ''; return false; }
  const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  $('clock').textContent = Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0');
  if (remaining === 0) {
    if (questionDeadline) {
      run.times[q.id] = 30000;
      run.picks[q.id] = -1;
      enteredAt = Date.now();
      save();
      drawQuestion();
    } else finish(true);
    return true;
  }
  return false;
}
$('type').onchange = () => {
  data.selectedType = $('type').value;
  save();
  drawControls();
};
$('subject').onchange = drawControls;
$('mock').onclick = () => begin('mock');
$('practice').onclick = () => begin('practice');
$('paced').onclick = () => begin('paced');
$('review').onclick = () => begin('review');
$('previous').onclick = () => move(-1);
$('next').onclick = () => move(1);
$('finish').onclick = () => { if (confirm('練習を終了して集計しますか？')) finish(); };

$('import').onchange = async event => {
  const input = event.currentTarget;
  const file = input.files[0];
  if (!file || data.run) return;
  try {
    const pack = JSON.parse(await file.text());
    if (data.run || !Array.isArray(pack) || !pack.length) throw new Error('問題の配列が必要です。');
    const ids = new Set(bank().map(q => q.id));
    const next = pack.map((q, index) => {
      const id = 'local:' + q?.id;
      if (!q || typeof q.id !== 'string' || !q.id.trim() || ids.has(id) ||
          !groups[q.type]?.includes?.(q.subject) || typeof q.source !== 'string' || !q.source.trim() ||
          typeof q.prompt !== 'string' || !q.prompt.trim() || !Array.isArray(q.choices) || q.choices.length < 2 ||
          !q.choices.every(c => typeof c === 'string' && c.trim()) ||
          !Number.isInteger(q.answer) || q.answer < 1 || q.answer > q.choices.length) {
        throw new Error((index + 1) + '問目の項目またはIDを確認してください。');
      }
      ids.add(id);
      const { type, subject, source, prompt, choices } = q;
      const url = q.url ? new URL(q.url) : null;
      if (url && url.protocol !== 'https:') throw new Error('出典URLはHTTPSで指定してください。');
      return { id, type, subject, source, prompt, choices, answer: q.answer - 1, url: url?.href,
        explanation: typeof q.explanation === 'string' ? q.explanation : undefined };
    });
    const prior = data.imported;
    data.imported = [...prior, ...next];
    if (save()) $('status').textContent = next.length + '問をこの端末に保存しました。';
    else data.imported = prior;
    drawControls();
  } catch (error) { $('status').textContent = error.message; }
  finally { input.value = ''; }
};
if (Object.hasOwn(groups, data.selectedType)) $('type').value = data.selectedType;
if (data.run) {
  const lookup = new Map(bank().map(q => [q.id, q]));
  currentQuestions = data.run.ids.map(id => lookup.get(id));
  if (!currentQuestions.length || currentQuestions.some(q => !q)) {
    data.run = null;
    currentQuestions = [];
    save();
    $('status').textContent = '前回の練習を復元できませんでした。練習を開始し直してください。';
  }
}
drawControls();
drawQuestion();
if (!data.run) drawResult();
setInterval(tick, 500);
