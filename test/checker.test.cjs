const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

function plantReviewFixture(t) {
  const original = path.resolve(__dirname, '..');
  const cache = path.join(original, '.cache');
  fs.mkdirSync(cache, { recursive: true });
  const site = fs.mkdtempSync(path.join(cache, 'checker-'));
  t.after(() => fs.rmSync(site, { recursive: true, force: true }));
  const theme = path.join(site, 'themes/material');
  for (const directory of ['tools', 'scripts']) fs.mkdirSync(path.join(theme, directory), { recursive: true });
  fs.mkdirSync(path.join(site, 'bin'));
  fs.writeFileSync(path.join(site, 'playwright.config.cjs'), 'module.exports = {};\n');
  fs.copyFileSync(path.join(original, 'tools/check.cjs'), path.join(theme, 'tools/check.cjs'));
  fs.copyFileSync(path.join(original, 'eslint.config.cjs'), path.join(theme, 'eslint.config.cjs'));
  return { site, theme };
}

function inviteChecker({ site, theme }, { includeSite = false, fix = false } = {}) {
  const script = 'require(process.argv[1])({ site: process.argv[2] }).catch(error => { console.error(error); process.exitCode = 1; })';
  const args = ['-e', script, path.join(theme, 'tools/check.cjs'), includeSite ? site : ''];
  if (fix) args.push('--', '--fix');
  return spawnSync(process.execPath, args, { cwd: site, encoding: 'utf8', timeout: 30000 });
}

test('checker accepts browser scripts and CommonJS files without rewriting them', t => {
  const fixture = plantReviewFixture(t);
  const file = path.join(fixture.theme, 'scripts/valid.js');
  const source = 'window.ready = true;\nmodule.exports = {};\n';
  fs.writeFileSync(file, source);
  const result = inviteChecker(fixture);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /Checked/);
  assert.equal(fs.readFileSync(file, 'utf8'), source);
});

test('checker rejects duplicate keys in theme JavaScript', t => {
  const fixture = plantReviewFixture(t);
  fs.writeFileSync(path.join(fixture.theme, 'scripts/invalid.js'), 'module.exports = { value: 1, value: 2 };\n');
  const result = inviteChecker(fixture);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /no-dupe-keys/);
});

test('checker includes site CommonJS files outside the theme directory', t => {
  const fixture = plantReviewFixture(t);
  fs.writeFileSync(path.join(fixture.site, 'bin/invalid.cjs'), 'module.exports = { value: 1, value: 2 };\n');
  const result = inviteChecker(fixture, { includeSite: true });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /no-dupe-keys/);
  assert.doesNotMatch(result.stdout, /outside of base path/);
});

test('checker fixes missing final newlines only when requested', t => {
  const fixture = plantReviewFixture(t);
  const file = path.join(fixture.theme, 'scripts/newline.cjs');
  fs.writeFileSync(file, 'module.exports = {}');
  const review = inviteChecker(fixture);
  assert.equal(review.status, 1, review.stdout + review.stderr);
  assert.match(review.stdout, /eol-last/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'module.exports = {}');
  const repair = inviteChecker(fixture, { fix: true });
  assert.equal(repair.status, 0, repair.stdout + repair.stderr);
  assert.equal(fs.readFileSync(file, 'utf8'), 'module.exports = {}\n');
});
