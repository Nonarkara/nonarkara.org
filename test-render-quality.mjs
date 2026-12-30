import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { AdaptiveResolution, preferredPixelRatio } from './render-quality.js';

assert.equal(preferredPixelRatio({ devicePixelRatio: 3, width: 390, height: 844, deviceMemory: 8, coarsePointer: true }), 2,
  'a capable phone starts at a crisp 2x render');
assert.equal(preferredPixelRatio({ devicePixelRatio: 3, width: 390, height: 844, deviceMemory: 2, coarsePointer: true }), 1.25,
  'a memory-constrained phone must not allocate a 3x world');
assert.equal(preferredPixelRatio({ devicePixelRatio: 2, width: 1440, height: 900, deviceMemory: 8 }), 1.5,
  'very large canvases use a bounded starting buffer');
assert.equal(preferredPixelRatio({ devicePixelRatio: 2, width: 1180, height: 820, coarsePointer: true }), 2,
  'a tablet starts at its own sharpness');
assert.equal(preferredPixelRatio({ devicePixelRatio: 2, width: 1366, height: 1024, coarsePointer: true }), 1.75,
  'the largest tablet is still bounded');

const renderer = {
  ratio: 1,
  domElement: { dataset: {} },
  getPixelRatio() { return this.ratio; },
  setPixelRatio(value) { this.ratio = value; },
};
const quality = new AdaptiveResolution(renderer, { maxPixelRatio: 2, sampleFrames: 4, settleMs: 0 });
assert.equal(renderer.ratio, 2, 'controller applies the preferred resolution immediately');
assert.equal(renderer.domElement.dataset.pixelRatio, '2', 'canvas exposes its active quality for live verification');
for (let i = 0; i < 4; i += 1) quality.sample(30);
assert.equal(renderer.ratio, 1.75, 'sustained slow frames lower cost one quiet step');
for (let window = 0; window < 2; window += 1) {
  for (let i = 0; i < 4; i += 1) quality.sample(12);
}
assert.equal(renderer.ratio, 1.75, 'two fast windows are not enough to shimmer upward');
for (let i = 0; i < 4; i += 1) quality.sample(12);
assert.equal(renderer.ratio, 2, 'three fast windows restore full quality');
quality.sample(1000);
assert.equal(renderer.ratio, 2, 'one noisy frame does not change a quality tier immediately');
for (let i = 0; i < 3; i += 1) quality.sample(16);
assert.equal(renderer.ratio, 1.75, 'visible long frames count as evidence of a stall');
const loading = new AdaptiveResolution({ ...renderer, domElement: { dataset: {} } }, { maxPixelRatio: 2, sampleFrames: 4 });
for (let i = 0; i < 8; i += 1) loading.sample(i % 2 ? 400 : 16);
assert.equal(loading.pixelRatio, 2, 'stalls while the world is loading do not soften it');
for (let i = 0; i < 40; i += 1) loading.sample(400);
assert(loading.pixelRatio < 2, 'the same stalls count once loading is over');
quality.setCeiling(1.25);
assert.equal(renderer.ratio, 1.25, 'resizing clamps the current buffer');
quality.setCeiling(2);
assert.equal(renderer.ratio, 1.25, 'a raised ceiling does not bypass recovery hysteresis');
assert.equal(preferredPixelRatio({ devicePixelRatio: 2, width: 1440, height: 900, detailPreview: true }), 2);
assert.equal(preferredPixelRatio({ devicePixelRatio: 2, width: 1920, height: 1080, detailPreview: true }), 1.5);
assert.equal(preferredPixelRatio({ devicePixelRatio: 1.4, width: 1024, height: 768 }), 1.5,
  'the default policy still rounds to nearest');
assert.equal(preferredPixelRatio({ devicePixelRatio: 3, width: 390, height: 844, detailPreview: true, deviceMemory: 2 }), 1.25);

const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
for (const token of [
  'new AdaptiveResolution(renderer',
  'window.visualViewport?.addEventListener',
  'frameScale = dtFrame * 60',
  'RENDER_QUALITY.sample(rawFrameMs)',
]) assert(app.includes(token), `runtime quality integration missing: ${token}`);
const loop = app.slice(app.indexOf('function animate() {'), app.indexOf('\n}', app.indexOf('function animate() {')));
assert(loop.includes('const t =') && !/[^\w.$]t\(/.test(loop), 'the frame clock hides t(): translate with say() inside animate');

console.log('render quality: adaptive DPR · resize coalescing · refresh-rate-correct motion');
