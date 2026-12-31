import type { RadioFeedback, Track } from '../types/player.types';

const SKIP_MAX_SECONDS = 45;
const SKIP_MAX_RATIO = 0.5;
const FINISHED_MIN_RATIO = 0.7;
const MAX_FINISHED = 2;
const MAX_SKIPPED = 20;
const SKIPS_TO_DROP_ARTIST = 2;
const ARTIST_SEPARATOR = /,\s*|\s+feat\.?\s+|\s+ft\.?\s+|\s+&\s+/i;

let feedback: RadioFeedback = { finishedIds: [], skippedArtists: [] };

function getMainArtist(artist: string): string {
  return (artist.split(ARTIST_SEPARATOR)[0] ?? '').trim().toLowerCase();
}

export function getRadioFeedback(): RadioFeedback {
  return feedback;
}

export function resetRadioFeedback(): void {
  feedback = { finishedIds: [], skippedArtists: [] };
}

export function recordRadioFeedback(track: Track, listenedSeconds: number): void {
  const ratio = track.durationSeconds > 0 ? listenedSeconds / track.durationSeconds : 1;
  const artist = getMainArtist(track.artist);
  if (listenedSeconds < SKIP_MAX_SECONDS && ratio < SKIP_MAX_RATIO) {
    feedback = {
      ...feedback,
      skippedArtists: [...feedback.skippedArtists, artist].slice(-MAX_SKIPPED)
    };
  } else if (ratio >= FINISHED_MIN_RATIO) {
    feedback = {
      finishedIds: [...feedback.finishedIds, track.videoId].slice(-MAX_FINISHED),
      skippedArtists: feedback.skippedArtists.filter((name) => name !== artist)
    };
  }
}

export function isTiredOf(artist: string): boolean {
  const name = getMainArtist(artist);
  return (
    feedback.skippedArtists.filter((skipped) => skipped === name).length >= SKIPS_TO_DROP_ARTIST
  );
}
