import { TrackFeaturesModel } from '../../models/TrackFeatures';
import { parseTrackFeatures } from '../../utils/djFeaturesInput';

export default defineEventHandler(async (event): Promise<{ success: boolean }> => {
  const { t } = useServerTranslation(event);
  const features = parseTrackFeatures(await readBody<unknown>(event));
  if (!features) {
    throw createError({ statusCode: 400, message: t('player.errors.invalidPayload') });
  }
  await TrackFeaturesModel.updateOne(
    { videoId: features.videoId },
    { $setOnInsert: features },
    { upsert: true }
  );
  return { success: true };
});
