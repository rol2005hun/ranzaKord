import { TrackFeaturesModel } from '../../models/TrackFeatures';
import { parseTrackIds } from '../../utils/djFeaturesInput';

import type { SharedTrackFeatures } from '#shared/types/djFeatures.types';

export default defineEventHandler(async (event): Promise<SharedTrackFeatures[]> => {
  const { t } = useServerTranslation(event);
  const videoIds = parseTrackIds(await readBody<unknown>(event));
  if (!videoIds) {
    throw createError({ statusCode: 400, message: t('player.errors.invalidPayload') });
  }
  return await TrackFeaturesModel.find({ videoId: { $in: videoIds } })
    .select('-_id videoId bpm firstBeat key energy drop')
    .lean<SharedTrackFeatures[]>();
});
