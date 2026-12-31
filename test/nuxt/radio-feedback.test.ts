import { beforeEach, describe, expect, it } from 'vitest';

import { usePlayerStore } from '@/features/player/stores/usePlayerStore';
import {
  getRadioFeedback,
  isTiredOf,
  recordRadioFeedback,
  resetRadioFeedback
} from '@/features/player/utils/radioFeedback';

import type { Track } from '@/features/player/types/player.types';

const toTrack = (videoId: string, artist: string, isRadio = true): Track => ({
  videoId,
  title: videoId,
  artist,
  thumbnailUrl: '',
  durationSeconds: 200,
  isRadio
});

describe('radio feedback', () => {
  beforeEach(resetRadioFeedback);

  it('gives up on an artist after two quick skips and forgives a finished song', () => {
    recordRadioFeedback(toTrack('a', 'Anna, Bela'), 10);
    expect(isTiredOf('Anna')).toBe(false);
    recordRadioFeedback(toTrack('b', 'Anna'), 12);
    expect(isTiredOf('anna')).toBe(true);
    recordRadioFeedback(toTrack('c', 'Anna'), 190);
    expect(isTiredOf('Anna')).toBe(false);
    expect(getRadioFeedback().finishedIds).toEqual(['c']);
  });

  it('drops only the later radio songs of that artist from the queue', () => {
    const store = usePlayerStore();
    store.setQueue([
      toTrack('played', 'Anna'),
      toTrack('next', 'Anna'),
      toTrack('picked', 'Anna', false),
      toTrack('gone', 'Anna'),
      toTrack('stays', 'Bela')
    ]);
    store.dropUpcomingRadio(store.queue[1] as Track, (artist) => artist === 'Anna');
    expect(store.queue.map(({ videoId }) => videoId)).toEqual([
      'played',
      'next',
      'picked',
      'stays'
    ]);
  });
});
