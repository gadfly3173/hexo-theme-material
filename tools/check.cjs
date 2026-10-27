const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const yaml = require('js-yaml');
const { ESLint } = require('eslint');

async function check({ site } = {}) {
  const theme = path.resolve(__dirname, '..');
  const fix = process.argv.includes('--fix');
  const files = directory => fs.existsSync(directory)
    ? fs.readdirSync(directory, { recursive: true }).map(file => path.join(directory, file)) : [];
  const templates = files(path.join(theme, 'layout')).filter(file => file.endsWith('.ejs'));
  for (const file of templates) ejs.compile(fs.readFileSync(file, 'utf8'), { filename: file });
  const configuration = [path.join(theme, '_config.template.yml'), path.join(theme, '_config.yml'),
    ...files(path.join(theme, 'languages')), ...files(path.join(theme, '.github/workflows'))];
  if (site) configuration.push(path.join(site, '_config.yml'), ...files(path.join(site, '.github/workflows')));
  for (const file of configuration) {
    if (/\.ya?ml$/.test(file) && fs.existsSync(file)) yaml.load(fs.readFileSync(file, 'utf8'));
  }
  const eslint = new ESLint({ cwd: site || theme, overrideConfigFile: true, fix, overrideConfig: require('../eslint.config.cjs') });
  const sources = [path.join(theme, 'eslint.config.cjs'),
    ...['tools', 'scripts', 'source/js', 'test'].flatMap(directory => files(path.join(theme, directory)))];
  if (site) sources.push(...files(path.join(site, 'bin')), ...files(path.join(site, 'test')), path.join(site, 'playwright.config.cjs'));
  const javascript = sources.filter(file => /\.(c?js)$/.test(file) && !file.includes(`${path.sep}vendor${path.sep}`));
  const results = await eslint.lintFiles(javascript);
  if (fix) await ESLint.outputFixes(results);
  const output = (await eslint.loadFormatter('stylish')).format(results);
  if (output) console.log(output);
  if (results.some(result => result.errorCount)) process.exitCode = 1;
  else console.log(`Checked ${templates.length} EJS templates, YAML configuration, and ${javascript.length} JavaScript files.`);
}

module.exports = check;
if (require.main === module) check().catch(error => { console.error(error); process.exitCode = 1; });
