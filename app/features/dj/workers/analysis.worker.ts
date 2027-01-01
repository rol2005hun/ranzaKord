import { analyzeSamples } from '../utils/sampleAnalysis';

import type { AnalysisReply, AnalysisRequest } from '../types/dj.types';

self.onmessage = ({ data: { id, input } }: MessageEvent<AnalysisRequest>): void => {
  let reply: AnalysisReply;
  try {
    reply = { id, analysis: analyzeSamples(input) };
  } catch (error) {
    reply = { id, error: String(error) };
  }
  self.postMessage(reply);
};
