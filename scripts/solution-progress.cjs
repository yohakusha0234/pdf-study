const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const solutionFile = 'exam-materials/solutions.json';
const catalogFile = 'exam-materials/catalog.json';
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const solutionsText = read(solutionFile);
const solutions = JSON.parse(solutionsText);
const catalog = JSON.parse(read(catalogFile));
const aichiSubjects = ['社会科学', '自然科学', '数的推理'];
const queue = [3, 1, 2].map((answer, index) => ({
  id: String(index),
  paper: '愛知県 教養試験（高卒程度）',
  subject: aichiSubjects[index],
  answer,
  original: 'https://www.pref.aichi.jp/uploaded/attachment/606236.pdf#page=' + (index + 1),
  key: 'https://www.pref.aichi.jp/soshiki/jinji-syokuin/sikenmondai-reidai.html',
  images: []
}));

for (const paper of catalog) for (const q of paper.questions) {
  queue.push({
    id: paper.id + '-' + q.number,
    paper: paper.year + ' ' + paper.exam,
    subject: q.subject,
    answer: q.answer,
    original: paper.pdf + '#page=' + q.page,
    key: paper.keyUrl,
    images: q.images
  });
}
const byId = new Map(queue.map(q => [q.id, q]));
assert.ok(byId.size >= 398, 'Previously published questions are missing');
assert.equal(queue.length, byId.size);
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
for (const [id, explanation] of Object.entries(solutions)) {
  const q = byId.get(id);
  assert.ok(q, 'Unknown question: ' + id);
  assert.equal(explanation.answer, q.answer, 'Official answer mismatch: ' + id);
  assert.ok(nonempty(explanation.idea) && nonempty(explanation.check), 'Missing explanation text: ' + id);
  assert.ok(Array.isArray(explanation.steps) && explanation.steps.length >= 2, 'Missing steps: ' + id);
  for (const step of explanation.steps) {
    assert.ok(nonempty(step.text), 'Missing step text: ' + id);
    if (step.equations !== undefined) assert.ok(Array.isArray(step.equations) && step.equations.every(nonempty), id);
  }
  for (const source of explanation.sources || []) {
    assert.ok(nonempty(source.label) && new URL(source.url).protocol === 'https:', 'Invalid source: ' + id);
  }
}
const pending = queue.filter(q => !Object.hasOwn(solutions, q.id));
const priority = q => {
  const reasoning = ['数的推理', '判断推理'].includes(q.subject);
  return reasoning ? (q.id.startsWith('general-') ? 0 : 1) : 2;
};
pending.sort((a, b) => priority(a) - priority(b));

const args = process.argv.slice(2);
const additions = args.includes('--allow-new-materials');
const baseline = args.indexOf('--baseline');
if (baseline !== -1) {
  const revision = args[baseline + 1];
  assert.ok(revision && !revision.startsWith('-'), 'Provide a Git baseline revision');
  const gitShow = file => execFileSync('git', ['show', revision + ':' + file], { cwd: root, encoding: 'utf8' });
  const previousCatalog = gitShow(catalogFile);
  if (additions) {
    const existing = JSON.parse(previousCatalog);
    assert.deepEqual(catalog.slice(0, existing.length), existing, 'Previously published materials changed');
    const allowedNew = new Set(catalog.slice(existing.length).flatMap(paper => paper.questions.flatMap(question => question.images)));
    const changes = execFileSync('git', ['diff', '--name-status', revision, '--', 'exam-materials'], { cwd: root, encoding: 'utf8' });
    for (const line of changes.trim().split('\n').filter(Boolean)) {
      const [status, file] = line.split('\t');
      assert.ok(file === catalogFile || (status === 'A' && allowedNew.has(file)), 'Unexpected material change: ' + file);
    }
    const assetPaths = new Set();
    const imageHashes = new Set();
    for (const q of queue) for (const image of q.images) {
      assert.match(image, /^exam-materials\/[a-z0-9-]+\/[a-z0-9.-]+\.png$/);
      const hash = require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root, image))).digest('hex');
      assert.ok(!assetPaths.has(image) && !imageHashes.has(hash), 'Duplicate question image: ' + image);
      assetPaths.add(image);
      imageHashes.add(hash);
    }
  } else {
    assert.ok(read(catalogFile) === previousCatalog, 'The official question catalog changed');
  }
  const old = JSON.parse(gitShow(solutionFile));
  for (const [id, value] of Object.entries(old)) {
    assert.deepEqual(solutions[id], value, 'Published explanation changed: ' + id);
  }
}
async function main() {
  if (args.includes('--live')) {
    const url = 'https://yohakusha0234.github.io/pdf-study/' + solutionFile;
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(20000) });
    assert.equal(response.status, 200);
    assert.ok(await response.text() === solutionsText, 'Public explanations differ from this checkout');
    const materials = await fetch('https://yohakusha0234.github.io/pdf-study/' + catalogFile, {
      cache: 'no-store', signal: AbortSignal.timeout(20000)
    });
    assert.equal(materials.status, 200);
    assert.ok(await materials.text() === read(catalogFile), 'Public materials differ from this checkout');
    console.log('GitHub Pages matches this checkout.');
  }
  if (args.includes('--pending')) {
    console.log(JSON.stringify(pending, null, 2));
    return;
  }
  console.log(JSON.stringify({ total: queue.length, ready: queue.length - pending.length, pending: pending.length }));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
