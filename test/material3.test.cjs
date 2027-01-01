const { test } = require('node:test');
const assert = require('node:assert/strict');

function contrast(foreground, background) {
  const luminance = hex => hex.slice(1).match(/../g).map(value => parseInt(value, 16) / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + .05) / (values[1] + .05);
}

test('Material 3 builds readable light and dark color roles from different brand seeds', () => {
  const generateMaterialColors = require('../scripts/lib/material_colors');
  for (const seed of ['#0097a7', '#6750a4', '#ff0000', '#000000', '#ffffff']) {
    const colors = generateMaterialColors({ material_design: { seed_color: seed } });
    for (const scheme of [colors.light, colors.dark]) {
      for (const [foreground, background] of [
        ['on-primary', 'primary'], ['on-primary-container', 'primary-container'],
        ['on-secondary-container', 'secondary-container'], ['on-tertiary-container', 'tertiary-container'],
        ['on-surface', 'surface'], ['on-surface-variant', 'surface-container-highest'],
        ['primary', 'surface-container-low'], ['on-error', 'error']
      ]) {
        assert.ok(contrast(scheme[foreground], scheme[background]) >= 4.5, `${seed}: ${foreground} on ${background}`);
      }
      for (const role of ['surface-container-lowest', 'surface-container-low', 'surface-container', 'surface-container-high', 'surface-container-highest', 'outline', 'outline-variant']) {
        assert.match(scheme[role], /^#[\da-f]{6}$/);
      }
    }
    assert.notEqual(colors.light.surface, colors.dark.surface);
  }
});

test('Material 3 honors the existing theme color and safely recovers from invalid seeds', () => {
  const generateMaterialColors = require('../scripts/lib/material_colors');
  const fallback = generateMaterialColors();
  assert.deepEqual(generateMaterialColors({ uiux: { theme_color: '#0097a7' } }), fallback);
  assert.deepEqual(generateMaterialColors({ material_design: { seed_color: 'red;}</style>' } }), fallback);
  assert.deepEqual(generateMaterialColors({ material_design: { seed_color: 42 } }), fallback);
  assert.deepEqual(generateMaterialColors({ material_design: { seed_color: '#abc' } }), generateMaterialColors({ uiux: { theme_color: '#aabbcc' } }));
  assert.notEqual(generateMaterialColors({ uiux: { theme_color: '#6750a4' } }).light.primary, fallback.light.primary);
});
