import { findBeatGrid } from './beatGrid';
import { findKey } from './musicalKey';
import { findStructure } from './trackStructure';
import { createOverview, createWaveform, findCues } from './waveform';

import type { BeatGrid, SampleAnalysisInput, TrackAnalysis } from '../types/dj.types';

const DROP_SHARE = 0.5;
const FALLBACK_GRID: BeatGrid = { bpm: 120, firstBeat: 0 };

export function analyzeSamples({
  samples,
  sampleRate,
  duration,
  known
}: SampleAnalysisInput): TrackAnalysis {
  const waveform = createWaveform(samples, sampleRate);
  const { bpm, firstBeat } = known ?? findBeatGrid(samples, sampleRate) ?? FALLBACK_GRID;
  const { bars, phraseStart, gain, energy } = findStructure(samples, sampleRate, {
    bpm,
    firstBeat
  });
  const rises = bars
    .filter(({ time }) => time <= duration * DROP_SHARE)
    .map(({ change }) => change);
  return {
    bpm,
    firstBeat,
    key: known?.key ?? findKey(samples, sampleRate),
    waveform,
    overview: createOverview(waveform),
    cues: findCues(waveform, { bpm, firstBeat: phraseStart }, duration),
    bars,
    gain,
    energy,
    drop: Math.min(1, Math.max(0, ...rises))
  };
}
