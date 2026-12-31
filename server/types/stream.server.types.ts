export interface StaggerOptions {
  initialCount: number;
  batchSize: number;
  delayMs: number;
}

export interface ClientWins {
  _id: string;
  wins: number;
}

export interface StreamFile {
  itag?: number;
  contentLength?: number;
}

export interface ProbeRange {
  start: number;
  end: number;
}

export interface CachedChunk {
  buffer?: Uint8Array;
}

export interface ChunkBlock {
  start: number;
  end: number;
}
