import type { MatchableTrack } from '@/types/trackMatching.types';

const MIN_TITLE_SIMILARITY = 0.6;
const CLOSE_DURATION_SECONDS = 3;
const MAX_VIDEO_DURATION_GAP_SECONDS = 30;
const ALTERNATE_VERSION =
  /\b(?:live|koncert|concert|karaoke|cover|feldolgozas|instrumental|backing|remix|nightcore|slowed|sped|reverb|tutorial|reaction)\b/;
const ARTIST_SEPARATOR = /\s*(?:,|&|\/|\bfeat\b\.?|\bft\b\.?|\bx\b)\s*/i;

function normalizeText(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function normalizeTitle(title: string): string {
  const withoutDetails = title
    .replace(/[([{][^)\]}]*[)\]}]/g, ' ')
    .replace(/\s+[-–—]\s+.*$/, ' ')
    .replace(/\s(?:feat|ft)\.?\s.*$/i, ' ');
  return normalizeText(withoutDetails) || normalizeText(title);
}

function getBigrams(text: string): string[] {
  const compact = text.replace(/ /g, '');
  if (compact.length < 2) return [compact];
  return Array.from({ length: compact.length - 1 }, (_, index) => compact.slice(index, index + 2));
}

function getDiceSimilarity(first: string, second: string): number {
  if (first === second) return 1;
  const firstBigrams = getBigrams(first);
  const remaining = getBigrams(second);
  const total = firstBigrams.length + remaining.length;
  let shared = 0;
  for (const bigram of firstBigrams) {
    const index = remaining.indexOf(bigram);
    if (index === -1) continue;
    remaining.splice(index, 1);
    shared++;
  }
  return (2 * shared) / total;
}

function containsWords(text: string, words: string): boolean {
  return words.length > 0 && ` ${text} `.includes(` ${words} `);
}

export function getTitleSimilarity(first: string, second: string): number {
  const firstBase = normalizeTitle(first);
  const secondBase = normalizeTitle(second);
  const isContained =
    containsWords(normalizeText(first), secondBase) ||
    containsWords(normalizeText(second), firstBase);
  return Math.max(getDiceSimilarity(firstBase, secondBase), isContained ? 0.9 : 0);
}

export function hasSharedArtist(first: string, second: string): boolean {
  const split = (artist: string): string[] =>
    artist.split(ARTIST_SEPARATOR).map(normalizeText).filter(Boolean);
  const secondArtists = split(second);
  return split(first).some((artist) =>
    secondArtists.some(
      (other) =>
        containsWords(artist, other) ||
        containsWords(other, artist) ||
        getDiceSimilarity(artist, other) >= 0.8
    )
  );
}

export function getTrackMatchScore(wanted: MatchableTrack, candidate: MatchableTrack): number {
  const titleSimilarity = getTitleSimilarity(wanted.title, candidate.title);
  const isSameArtist = hasSharedArtist(wanted.artist, candidate.artist);
  const hasDurations = Boolean(wanted.durationSeconds && candidate.durationSeconds);
  const durationGap = hasDurations
    ? Math.abs((wanted.durationSeconds ?? 0) - (candidate.durationSeconds ?? 0))
    : Infinity;
  const isCloseDuration = durationGap <= CLOSE_DURATION_SECONDS;

  if (titleSimilarity < MIN_TITLE_SIMILARITY || !isSameArtist) return 0;
  return titleSimilarity + (isCloseDuration ? 0.5 : 0);
}

function findBest<T>(candidates: T[], getScore: (candidate: T) => number): T | null {
  let best: T | null = null;
  let bestScore = 0;
  for (const candidate of candidates) {
    const score = getScore(candidate);
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}

export function findBestTrackMatch<T extends MatchableTrack>(
  wanted: MatchableTrack,
  candidates: T[]
): T | null {
  return findBest(candidates, (candidate) => getTrackMatchScore(wanted, candidate));
}

export function isAlternateVersion(wanted: MatchableTrack, candidate: MatchableTrack): boolean {
  return (
    ALTERNATE_VERSION.test(normalizeText(candidate.title)) &&
    !ALTERNATE_VERSION.test(normalizeText(wanted.title))
  );
}

export function isUnwantedVersion(wanted: MatchableTrack, candidate: MatchableTrack): boolean {
  const isSameLength =
    Boolean(wanted.durationSeconds && candidate.durationSeconds) &&
    Math.abs((wanted.durationSeconds ?? 0) - (candidate.durationSeconds ?? 0)) <=
      CLOSE_DURATION_SECONDS;
  return isAlternateVersion(wanted, candidate) && !isSameLength;
}

export function getVideoMatchScore(wanted: MatchableTrack, video: MatchableTrack): number {
  if (isAlternateVersion(wanted, video)) return 0;
  const videoTitle = normalizeText(video.title);

  const durationGap =
    wanted.durationSeconds && video.durationSeconds
      ? Math.abs(wanted.durationSeconds - video.durationSeconds)
      : null;
  if (durationGap !== null && durationGap > MAX_VIDEO_DURATION_GAP_SECONDS) return 0;

  const officialScore = getTrackMatchScore(wanted, video);
  if (officialScore > 0) return 1 + officialScore;

  const primaryArtist = normalizeText(wanted.artist.split(ARTIST_SEPARATOR)[0] ?? '');
  const isNamedInTitle =
    containsWords(videoTitle, primaryArtist) &&
    containsWords(videoTitle, normalizeTitle(wanted.title));
  const isSameLength = durationGap !== null && durationGap <= CLOSE_DURATION_SECONDS;
  return isNamedInTitle && isSameLength ? 1 : 0;
}

export function findBestVideoMatch<T extends MatchableTrack>(
  wanted: MatchableTrack,
  videos: T[]
): T | null {
  return findBest(videos, (video) => getVideoMatchScore(wanted, video));
}
