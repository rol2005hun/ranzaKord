import type { MatchableTrack } from '@/types/trackMatching.types';

const MIN_TITLE_SIMILARITY = 0.6;
const CLOSE_DURATION_SECONDS = 3;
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

export function findBestTrackMatch<T extends MatchableTrack>(
  wanted: MatchableTrack,
  candidates: T[]
): T | null {
  let best: T | null = null;
  let bestScore = 0;
  for (const candidate of candidates) {
    const score = getTrackMatchScore(wanted, candidate);
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}
