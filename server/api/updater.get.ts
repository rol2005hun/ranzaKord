import { isError } from 'h3';

interface GithubAsset {
  name: string;
  browser_download_url: string;
}

interface GithubRelease {
  draft?: boolean;
  assets: GithubAsset[];
}

interface CachedUpdaterManifest {
  data: Record<string, unknown>;
  expiresAt: number;
}

const REPO_RELEASES_URL = 'https://api.github.com/repos/rol2005hun/ranzaKord/releases';
const CACHE_TTL_MS = 60_000;

let cachedManifest: CachedUpdaterManifest | null = null;

function buildGithubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'User-Agent': 'ranzaKord-Updater',
    Accept: 'application/vnd.github+json'
  };
  const token = process.env.GITHUB_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export default defineEventHandler(async (event) => {
  if (cachedManifest && Date.now() < cachedManifest.expiresAt) {
    setResponseHeader(event, 'cache-control', 'public, max-age=60');
    return cachedManifest.data;
  }

  try {
    const releases = await $fetch<GithubRelease[]>(REPO_RELEASES_URL, {
      headers: buildGithubHeaders()
    });
    if (!releases || !releases.length) {
      throw createError({ statusCode: 404, message: 'No releases found' });
    }

    const releaseWithUpdater = releases.find(
      (release) =>
        !release.draft && release.assets.some((asset: GithubAsset) => asset.name === 'latest.json')
    );

    const latestJsonAsset = releaseWithUpdater?.assets.find(
      (asset: GithubAsset) => asset.name === 'latest.json'
    );
    if (!latestJsonAsset) {
      throw createError({
        statusCode: 404,
        message: 'latest.json not found in release assets'
      });
    }

    const rawManifest = await $fetch<string>(latestJsonAsset.browser_download_url, {
      responseType: 'text',
      headers: {
        'User-Agent': 'ranzaKord-Updater'
      }
    });

    const parsedManifest =
      typeof rawManifest === 'string'
        ? (JSON.parse(rawManifest) as Record<string, unknown>)
        : (rawManifest as Record<string, unknown>);

    cachedManifest = {
      data: parsedManifest,
      expiresAt: Date.now() + CACHE_TTL_MS
    };

    setResponseHeader(event, 'cache-control', 'public, max-age=60');
    return parsedManifest;
  } catch (err) {
    if (isError(err)) {
      throw err;
    }
    throw createError({
      statusCode: 500,
      message: 'Failed to fetch latest.json from GitHub'
    });
  }
});
