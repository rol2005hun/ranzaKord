import { SystemConfig } from '../../../models/SystemConfig';
import { resetAllInnertube } from '../../../utils/innertube';
import { assertDeveloperSession } from '../../../utils/session';
import { resetDeviceAuth } from '../../../utils/youtubeDeviceAuth';

export default defineEventHandler(async (event) => {
  await assertDeveloperSession(event);
  await SystemConfig.deleteOne({ key: 'youtube_oauth' });
  resetDeviceAuth();
  resetAllInnertube();
  return { success: true };
});
