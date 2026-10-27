const globals = require('globals');

module.exports = [{
  files: ['**/*.{js,cjs}'],
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'script',
    globals: { ...globals.browser, ...globals.node, hexo: 'readonly' }
  },
  rules: {
    'constructor-super': 'error',
    'no-dupe-args': 'error',
    'no-dupe-keys': 'error',
    'no-duplicate-case': 'error',
    'no-func-assign': 'error',
    'no-unreachable': 'error',
    'no-unsafe-finally': 'error',
    'valid-typeof': 'error',
    'eol-last': ['error', 'always']
  }
}];
