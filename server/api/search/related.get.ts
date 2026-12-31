import { getRelatedTracks } from '../../utils/relatedTracks';

import type { SearchResult } from '../../../app/features/search/types/search.types';

export default defineEventHandler(async (event): Promise<SearchResult[]> => {
  const { t } = useServerTranslation(event);
  const { videoId } = getQuery(event);
  if (typeof videoId !== 'string' || !videoId || videoId === 'undefined') {
    throw createError({ statusCode: 400, message: t('search.errors.missingQuery') });
  }

  try {
    return await getRelatedTracks(videoId);
  } catch (error) {
    console.error('Related API error:', error);
    throw createError({ statusCode: 500, message: t('search.errors.failedToFetch') });
  }
});
