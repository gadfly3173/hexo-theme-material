'use strict';
const { Hct, SchemeTonalSpot, MaterialDynamicColors, argbFromHex, hexFromArgb } = require('@material/material-color-utilities');
const roles = ['primary', 'onPrimary', 'primaryContainer', 'onPrimaryContainer',
  'secondary', 'onSecondary', 'secondaryContainer', 'onSecondaryContainer',
  'tertiary', 'onTertiary', 'tertiaryContainer', 'onTertiaryContainer',
  'error', 'onError', 'errorContainer', 'onErrorContainer',
  'surface', 'surfaceDim', 'surfaceBright', 'onSurface', 'onSurfaceVariant',
  'surfaceContainerLowest', 'surfaceContainerLow', 'surfaceContainer', 'surfaceContainerHigh', 'surfaceContainerHighest',
  'outline', 'outlineVariant', 'inverseSurface', 'inverseOnSurface', 'inversePrimary', 'shadow', 'scrim'];
const palettes = new Map();

module.exports = function generateMaterialColors(theme = {}) {
  let seed = theme.material_design?.seed_color || theme.uiux?.theme_color || '#0097a7';
  if (typeof seed !== 'string' || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(seed)) seed = '#0097a7';
  const argb = argbFromHex(seed);
  if (!palettes.has(argb)) {
    // Generate once per brand at build time so every page shares the same accessible color roles.
    const source = Hct.fromInt(argb);
    palettes.set(argb, Object.fromEntries(['light', 'dark'].map(mode => {
      const scheme = new SchemeTonalSpot(source, mode === 'dark', 0);
      return [mode, Object.fromEntries(roles.map(role => [
        role.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase()), hexFromArgb(MaterialDynamicColors[role].getArgb(scheme))
      ]))];
    })));
  }
  return palettes.get(argb);
};
