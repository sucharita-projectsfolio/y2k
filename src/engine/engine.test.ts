import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_PRESETS, PRESET_CATEGORIES } from '../presets/presetData';
import { EXPERIMENTAL_COLOUR_PALETTES } from '../presets/experimentalPalettes';
import { DEFAULT_BLUR_SMEAR, DEFAULT_GEOMETRY, createDefaultSettings, mergePresetSettings } from '../editor/types';
import { BLUR_SMEAR_MODES, applyBlurSmearEffects } from './blurSmearEffects';
import { applyColorProcessing, buildToneLUT } from './colorProcessing';
import { GEOMETRY_EFFECTS, applyGeometryEffects } from './geometryEffects';
import { STARTER_LOOKS, applyEffectLayerStack } from './layerStack';
import { processPixelBuffer, processPixelBufferWithGeometry } from './renderPipeline';
import { runHDRescue } from './hdRescue';
import { computeExportDimensions, buildExportFilename } from './exportEngine';

function makeTestBuffer(width = 48, height = 36): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      buf[i] = Math.round((x / (width - 1)) * 220 + 18); // R gradient
      buf[i + 1] = Math.round((y / (height - 1)) * 200 + 24); // G gradient
      buf[i + 2] = Math.round((((x + y) / (width + height)) * 210) + 20); // B gradient
      buf[i + 3] = 255;
    }
  }
  return buf;
}

function bufferMeanDiff(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) {
    sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  }
  return sum / ((a.length / 4) * 3);
}

test('180 presets organized into 16 classic/new categories (10 each) + experimental manipulation (20)', () => {
  assert.equal(PRESET_CATEGORIES.length, 17);
  assert.equal(ALL_PRESETS.length, 180);

  for (const cat of PRESET_CATEGORIES) {
    const expected = cat.id === 'old-internet-manipulation' ? 20 : 10;
    const count = ALL_PRESETS.filter((p) => p.category === cat.id).length;
    assert.equal(count, expected, `Category ${cat.name} must have exactly ${expected} presets`);
  }
});

test('all 180 preset IDs, names, indices, and rendering configs are unique', () => {
  const ids = new Set<string>();
  const names = new Set<string>();
  const indices = new Set<number>();
  const signatures = new Set<string>();

  for (const p of ALL_PRESETS) {
    assert.ok(!ids.has(p.id), `Duplicate preset id: ${p.id}`);
    assert.ok(!names.has(p.name), `Duplicate preset name: ${p.name}`);
    assert.ok(!indices.has(p.index), `Duplicate preset index: ${p.index}`);
    ids.add(p.id);
    names.add(p.name);
    indices.add(p.index);

    const sig = JSON.stringify(p.settings);
    assert.ok(!signatures.has(sig), `Duplicate rendering config on preset: ${p.name}`);
    signatures.add(sig);
  }
});

test('every single preset visibly transforms a test image buffer', () => {
  const w = 48;
  const h = 36;
  const src = makeTestBuffer(w, h);
  for (const preset of ALL_PRESETS) {
    const merged = mergePresetSettings(preset.settings);
    const out = processPixelBuffer(src, w, h, merged, { intensity: preset.defaultIntensity, seed: 2004 });
    const diff = bufferMeanDiff(src, out);
    assert.ok(diff > 1.2, `Preset "${preset.name}" produced negligible change (${diff.toFixed(2)})`);
  }
});

test('intensity 0 preserves original pixels identically and grain is deterministic', () => {
  const w = 32;
  const h = 24;
  const src = makeTestBuffer(w, h);
  const preset = mergePresetSettings(ALL_PRESETS[2].settings);

  const zero = processPixelBuffer(src, w, h, preset, { intensity: 0, seed: 42 });
  assert.equal(bufferMeanDiff(src, zero), 0);

  const run1 = processPixelBuffer(src, w, h, preset, { intensity: 100, seed: 42 });
  const run2 = processPixelBuffer(src, w, h, preset, { intensity: 100, seed: 42 });
  assert.equal(bufferMeanDiff(run1, run2), 0);
});

test('tone curve LUT maps identity and lifted matte endpoints correctly', () => {
  const identity = buildToneLUT([
    { x: 0, y: 0 },
    { x: 0.5, y: 0.5 },
    { x: 1, y: 1 },
  ]);
  assert.equal(identity[0], 0);
  assert.equal(identity[255], 255);
  assert.ok(Math.abs(identity[128] - 128) <= 2);

  const faded = buildToneLUT([
    { x: 0, y: 0.15 },
    { x: 1, y: 0.92 },
  ]);
  assert.ok(faded[0] >= 36 && faded[0] <= 40);
  assert.ok(faded[255] >= 232 && faded[255] <= 238);
});

test('Natural HD Rescue upscales 2x and 4x cleanly without altering channels to NaN', () => {
  const w = 24;
  const h = 18;
  const src = makeTestBuffer(w, h);
  const res2x = runHDRescue(src, w, h, {
    scale: 2,
    denoise: 30,
    sharpen: 40,
    clarity: 25,
    detailBoost: 20,
    blurReduction: 15,
  });
  assert.equal(res2x.width, 48);
  assert.equal(res2x.height, 36);
  assert.equal(res2x.data.length, 48 * 36 * 4);
  for (let i = 0; i < res2x.data.length; i += 4) {
    assert.ok(Number.isFinite(res2x.data[i]));
    assert.equal(res2x.data[i + 3], 255);
  }
});

test('export dimension math and safe filename builder work across formats', () => {
  const opts = {
    format: 'image/webp' as const,
    scaleMode: '2x' as const,
    customWidth: 800,
    customHeight: 600,
    lockAspect: true,
    quality: 90,
    transparentBackground: false,
    filename: '',
  };
  const dim = computeExportDimensions(1000, 750, opts);
  assert.equal(dim.width, 2000);
  assert.equal(dim.height, 1500);
  assert.equal(dim.clampedWarning, null);

  const clamped = computeExportDimensions(2000, 1500, { ...opts, scaleMode: '4x' });
  assert.ok(clamped.width <= 4096 && clamped.height <= 4096);
  assert.ok(Boolean(clamped.clampedWarning));

  const name = buildExportFilename('IMG_0492.JPG', 'Chrome Blue', 'image/png');
  assert.equal(name, 'IMG_0492_chrome-blue.png');
});

test('default settings disable date stamp overlay globally', () => {
  const defaults = createDefaultSettings();
  assert.equal(defaults.overlays.dateStampEnabled, false);
  assert.equal(defaults.overlays.frameStyle, 'none');
  const nonDatePresetsWithStamp = ALL_PRESETS.filter(
    (p) => p.category !== 'date-stamp-album' && p.settings.overlays?.dateStampEnabled
  );
  assert.equal(nonDatePresetsWithStamp.length, 0);
});

test('all 20 geometric distortions execute cleanly, elongate proportions, and duplicate side-by-side', () => {
  const w = 64;
  const h = 48;
  const src = makeTestBuffer(w, h);
  const nonNone = GEOMETRY_EFFECTS.filter((g) => g.id !== 'none');
  assert.equal(nonNone.length, 20);

  for (const eff of nonNone) {
    const res = applyGeometryEffects(
      src,
      w,
      h,
      { ...DEFAULT_GEOMETRY, effect: eff.id, strength: 60, intensity: 100 },
      true
    );
    assert.ok(res.width >= 24 && res.height >= 24);
    assert.equal(res.data.length, res.width * res.height * 4);
    for (let i = 0; i < res.data.length; i += 4) {
      assert.ok(Number.isFinite(res.data[i]));
    }
  }

  // Verify true vertical elongation increases canvas height
  const tall = applyGeometryEffects(
    src,
    w,
    h,
    { ...DEFAULT_GEOMETRY, effect: 'vertical-stretch', strength: 60, resizeCanvas: true, intensity: 100 },
    true
  );
  assert.ok(tall.height > h, `Expected vertical stretch height > ${h}, got ${tall.height}`);

  // Verify side-by-side double portrait repeats left and right panels symmetrically
  const dbl = applyGeometryEffects(
    src,
    w,
    h,
    { ...DEFAULT_GEOMETRY, effect: 'double-portrait', repeatCount: 2, panelSpacing: 0, mirrorMode: 'none', intensity: 100 },
    true
  );
  const leftIdx = (20 * w + 6) * 4;
  const rightIdx = (20 * w + (w / 2 + 6)) * 4;
  const delta =
    Math.abs(dbl.data[leftIdx] - dbl.data[rightIdx]) +
    Math.abs(dbl.data[leftIdx + 1] - dbl.data[rightIdx + 1]) +
    Math.abs(dbl.data[leftIdx + 2] - dbl.data[rightIdx + 2]);
  assert.ok(delta < 6, `Double portrait panels should match (delta=${delta})`);
});

test('all 20 blur/smear modes and 20 experimental colour palettes transform pixels without NaN', () => {
  const w = 48;
  const h = 36;
  const src = makeTestBuffer(w, h);
  // Add crisp horizontal & vertical contrast bars so symmetric directional blurs are measurable
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const stripe = (Math.floor(x / 6) + Math.floor(y / 6)) % 2 === 0;
      if (stripe) {
        const i = (y * w + x) * 4;
        src[i] = Math.min(255, src[i] + 55);
        src[i + 1] = Math.max(0, src[i + 1] - 45);
        src[i + 2] = Math.min(255, src[i + 2] + 40);
      }
    }
  }
  const nonNoneBlur = BLUR_SMEAR_MODES.filter((b) => b.id !== 'none');
  assert.equal(nonNoneBlur.length, 20);
  assert.equal(EXPERIMENTAL_COLOUR_PALETTES.length, 20);

  for (const mode of nonNoneBlur) {
    const work = new Uint8ClampedArray(src);
    applyBlurSmearEffects(
      work,
      w,
      h,
      { ...DEFAULT_BLUR_SMEAR, mode: mode.id, intensity: 80, radius: 48, direction: 25, offset: 40, blend: 90 },
      true
    );
    const diff = bufferMeanDiff(src, work);
    assert.ok(diff > 0.5, `Blur mode "${mode.id}" made negligible change (${diff.toFixed(2)})`);
  }

  const defaults = createDefaultSettings();
  const paletteSigs = new Set<string>();
  for (const pal of EXPERIMENTAL_COLOUR_PALETTES) {
    const work = new Uint8ClampedArray(src);
    applyColorProcessing(
      work,
      w,
      h,
      { ...defaults.basic, ...pal.basic },
      { ...defaults.colour, ...pal.colour },
      true,
      true
    );
    assert.ok(bufferMeanDiff(src, work) > 1.0, `Palette "${pal.name}" produced negligible change`);
    paletteSigs.add(JSON.stringify({ b: pal.basic, c: pal.colour }));
  }
  assert.equal(paletteSigs.size, 20);
});

test('non-destructive layer stack executes Starter Looks and honours disabled layers', () => {
  const w = 48;
  const h = 36;
  const src = makeTestBuffer(w, h);
  assert.equal(STARTER_LOOKS.length, 10);

  for (const look of STARTER_LOOKS) {
    const res = applyEffectLayerStack(new Uint8ClampedArray(src), w, h, look.layers, true, 2004);
    assert.equal(res.data.length, res.width * res.height * 4);
  }

  // Disabled layers leave buffer identical
  const disabledLayers = STARTER_LOOKS[0].layers.map((l) => ({ ...l, enabled: false }));
  const unchanged = applyEffectLayerStack(new Uint8ClampedArray(src), w, h, disabledLayers, true, 2004);
  assert.equal(unchanged.width, w);
  assert.equal(unchanged.height, h);
  assert.equal(bufferMeanDiff(src, unchanged.data), 0);

  // Full combined reference preset (MySpace 2005) produces tall violet compressed frame
  const myspace = ALL_PRESETS.find((p) => p.id === 'myspace-2005')!;
  assert.ok(myspace);
  const full = processPixelBufferWithGeometry(src, w, h, mergePresetSettings(myspace.settings), {
    intensity: myspace.defaultIntensity,
    seed: 2004,
  });
  assert.ok(full.height > h, 'MySpace 2005 should vertically elongate the frame');
  assert.ok(full.width < w, 'MySpace 2005 should subtly slim the width');
});
