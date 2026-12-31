export interface StaggerOptions {
  initialCount: number;
  batchSize: number;
  delayMs: number;
}

export interface ClientWins {
  _id: string;
  wins: number;
}
