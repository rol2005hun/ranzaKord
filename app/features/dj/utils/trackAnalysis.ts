import { findBeatGrid } from './beatGrid';
import { findKey } from './musicalKey';
import { createOverview, createWaveform, findCues } from './waveform';

import type { BeatGrid, TrackAnalysis, TrackFeatures } from '../types/dj.types';

const ANALYSIS_RATE = 11025;
const FALLBACK_GRID: BeatGrid = { bpm: 120, firstBeat: 0 };

function letPageBreathe(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function toMono(buffer: AudioBuffer): { samples: Float32Array; sampleRate: number } {
  const step = Math.max(1, Math.round(buffer.sampleRate / ANALYSIS_RATE));
  const channels = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, index) =>
    buffer.getChannelData(index)
  );
  const samples = new Float32Array(Math.floor(buffer.length / step));
  for (let index = 0; index < samples.length; index++) {
    let sum = 0;
    for (const channel of channels) {
      for (let offset = 0; offset < step; offset++) sum += channel[index * step + offset]!;
    }
    samples[index] = sum / (step * channels.length);
  }
  return { samples, sampleRate: buffer.sampleRate / step };
}

export async function analyzeTrack(
  buffer: AudioBuffer,
  known: TrackFeatures | null = null
): Promise<TrackAnalysis> {
  const { samples, sampleRate } = toMono(buffer);
  await letPageBreathe();
  const waveform = createWaveform(samples, sampleRate);
  await letPageBreathe();
  const grid = known ?? findBeatGrid(samples, sampleRate) ?? FALLBACK_GRID;
  await letPageBreathe();
  const key = known?.key ?? findKey(samples, sampleRate);
  return {
    bpm: grid.bpm,
    firstBeat: grid.firstBeat,
    key,
    waveform,
    overview: createOverview(waveform),
    cues: findCues(waveform, grid, buffer.duration)
  };
}
