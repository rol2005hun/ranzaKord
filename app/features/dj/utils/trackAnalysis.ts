import AnalysisWorker from '../workers/analysis.worker?worker&inline';

import type {
  AnalysisReply,
  AnalysisRequest,
  MonoSamples,
  PendingAnalysis,
  SampleAnalysisInput,
  TrackAnalysis,
  TrackFeatures
} from '../types/dj.types';

const ANALYSIS_RATE = 11025;
const SAMPLES_PER_SLICE = 400_000;

const pending = new Map<number, PendingAnalysis>();
let worker: Worker | null = null;
let lastId = 0;

function letPageBreathe(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function toMono(buffer: AudioBuffer): Promise<MonoSamples> {
  const step = Math.max(1, Math.round(buffer.sampleRate / ANALYSIS_RATE));
  const channels = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, index) =>
    buffer.getChannelData(index)
  );
  const samples = new Float32Array(Math.floor(buffer.length / step));
  for (let start = 0; start < samples.length; start += SAMPLES_PER_SLICE) {
    const end = Math.min(samples.length, start + SAMPLES_PER_SLICE);
    for (let index = start; index < end; index++) {
      let sum = 0;
      for (const channel of channels) {
        for (let offset = 0; offset < step; offset++) sum += channel[index * step + offset]!;
      }
      samples[index] = sum / (step * channels.length);
    }
    await letPageBreathe();
  }
  return { samples, sampleRate: buffer.sampleRate / step };
}

function onReply({ data }: MessageEvent<AnalysisReply>): void {
  const request = pending.get(data.id);
  pending.delete(data.id);
  if (data.analysis) request?.resolve(data.analysis);
  else request?.reject(new Error(data.error));
}

function onWorkerError({ message }: ErrorEvent): void {
  worker?.terminate();
  worker = null;
  for (const { reject } of pending.values()) reject(new Error(message));
  pending.clear();
}

function getWorker(): Worker {
  if (!worker) {
    worker = new AnalysisWorker();
    worker.onmessage = onReply;
    worker.onerror = onWorkerError;
  }
  return worker;
}

function analyzeInWorker(input: SampleAnalysisInput): Promise<TrackAnalysis> {
  return new Promise((resolve, reject) => {
    const request: AnalysisRequest = { id: ++lastId, input };
    pending.set(request.id, { resolve, reject });
    getWorker().postMessage(request, [input.samples.buffer]);
  });
}

export async function analyzeTrack(
  buffer: AudioBuffer,
  known: TrackFeatures | null = null
): Promise<TrackAnalysis> {
  const mono = await toMono(buffer);
  return analyzeInWorker({
    ...mono,
    duration: buffer.duration,
    known: known && { bpm: known.bpm, firstBeat: known.firstBeat, key: known.key }
  });
}
