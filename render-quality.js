/**
 * Keep the world as sharp as the device can sustain, without letting a
 * high-density screen turn every frame into four or nine frames of work.
 * The controller starts at the best sensible device resolution, steps down
 * only after sustained missed frames, and needs three calm windows before it
 * steps back up. That hysteresis keeps resolution changes from shimmering.
 */

export function preferredPixelRatio({
  devicePixelRatio = 1,
  width = 1,
  height = 1,
  deviceMemory = 8,
  coarsePointer = false,
  detailPreview = false,
} = {}) {
  const dpr = Number.isFinite(devicePixelRatio) ? devicePixelRatio : 1;
  const memory = Number.isFinite(deviceMemory) ? deviceMemory : 8;
  const cssPixels = Math.max(1, width) * Math.max(1, height);

  let cap = 2;
  if (memory <= 2) cap = 1.25;
  else if (coarsePointer && memory <= 4) cap = 1.5;
  // A tablet is held closer than a laptop and has the graphics for it. The
  // controller below takes it back within seconds on one that does not.
  else if (cssPixels > 1_100_000) cap = coarsePointer ? 1.75 : 1.5;

  // Detail is a pixel budget, so it rounds down to stay inside it.
  if (detailPreview && !coarsePointer && memory >= 8) {
    cap = Math.min(2, Math.sqrt(5_184_000 / cssPixels));
    return Math.max(1, Math.floor(Math.min(dpr, cap) * 4 + 1e-8) / 4);
  }
  return Math.max(1, Math.round(Math.min(dpr, cap) * 4) / 4);
}

export class AdaptiveResolution {
  constructor(renderer, {
    maxPixelRatio = 2,
    minPixelRatio = 1,
    sampleFrames = 90,
    slowFrameMs = 22,
    fastFrameMs = 17.2,
    settleMs = 8000,
  } = {}) {
    this.renderer = renderer;
    this.maxPixelRatio = maxPixelRatio;
    this.minPixelRatio = Math.min(minPixelRatio, maxPixelRatio);
    this.sampleFrames = sampleFrames;
    this.slowFrameMs = slowFrameMs;
    this.fastFrameMs = fastFrameMs;
    this.settleMs = settleMs;
    this.pixelRatio = maxPixelRatio;
    this.frames = 0;
    this.totalMs = 0;
    this.fastWindows = 0;
    this.apply(this.pixelRatio);
  }

  apply(next) {
    const ratio = Math.max(
      this.minPixelRatio,
      Math.min(this.maxPixelRatio, Math.round(next * 4) / 4),
    );
    const unchanged = ratio === this.pixelRatio && this.renderer.getPixelRatio?.() === ratio;
    this.pixelRatio = ratio;
    if (this.renderer.domElement?.dataset) {
      this.renderer.domElement.dataset.pixelRatio = String(ratio);
    }
    if (unchanged) return false;
    this.renderer.setPixelRatio(ratio);
    return true;
  }

  resetSamples() {
    this.frames = 0;
    this.totalMs = 0;
    this.fastWindows = 0;
  }

  setCeiling(max) {
    if (max === this.maxPixelRatio) return;
    this.maxPixelRatio = Math.max(this.minPixelRatio, max);
    this.resetSamples();
    this.apply(this.pixelRatio);
  }

  sample(frameMs) {
    // The room lifecycle discards the first frame after a pause. A long
    // frame while the room is running is evidence of a stall, not a pause.
    if (!Number.isFinite(frameMs) || frameMs <= 0) return false;
    // Building the world stalls frames whatever the resolution is, so long
    // frames in the first seconds say nothing about the GPU.
    if (this.settleMs > 0) {
      this.settleMs -= frameMs;
      if (frameMs > 100) return false;
    }
    this.frames += 1;
    this.totalMs += Math.min(frameMs, 150);
    if (this.frames < this.sampleFrames) return false;

    const average = this.totalMs / this.frames;
    this.frames = 0;
    this.totalMs = 0;

    if (average > this.slowFrameMs && this.pixelRatio > this.minPixelRatio) {
      this.fastWindows = 0;
      return this.apply(this.pixelRatio - 0.25);
    }

    if (average < this.fastFrameMs && this.pixelRatio < this.maxPixelRatio) {
      this.fastWindows += 1;
      if (this.fastWindows >= 3) {
        this.fastWindows = 0;
        return this.apply(this.pixelRatio + 0.25);
      }
    } else {
      this.fastWindows = 0;
    }
    return false;
  }
}
