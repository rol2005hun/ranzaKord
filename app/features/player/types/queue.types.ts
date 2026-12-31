export type PlaybackOrder = 'sequential' | 'random' | 'reverse';

export interface QueueOrderOption {
  label: string;
  value: PlaybackOrder;
  icon: string;
}
