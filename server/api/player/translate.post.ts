import { ofetch } from 'ofetch';
import type { ServerSession } from '../../types/auth.server.types';

export default defineEventHandler(async (event) => {
  const session = await useAppSession(event);
  const sessionData = session.data as Partial<ServerSession>;
  const { t } = useServerTranslation(event);

  if (!sessionData.user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }

  const body = await readBody<{ text: string; targetLang?: string }>(event);

  if (
    !body ||
    typeof body.text !== 'string' ||
    body.text.trim() === '' ||
    body.text.length > 10_000
  ) {
    throw createError({ statusCode: 400, message: t('core.errors.invalidInput') });
  }

  const rawLang = typeof body.targetLang === 'string' ? body.targetLang.trim() : 'hu';
  const targetLang = /^[a-zA-Z-]{2,10}$/.test(rawLang) ? rawLang : 'hu';

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(body.text)}`;
    const response = await ofetch(url, {
      parseResponse: JSON.parse,
      timeout: 6000
    });

    if (Array.isArray(response) && Array.isArray(response[0])) {
      const translatedText = response[0]
        .map((x: unknown[]) => x[0] as string)
        .filter(Boolean)
        .join('');
      const detectedLang = typeof response[2] === 'string' ? response[2] : undefined;
      return { translatedText, detectedLang };
    }

    throw new Error('Invalid translation response format');
  } catch (error) {
    console.error('Translation error:', error);
    throw createError({ statusCode: 500, message: 'Translation failed' });
  }
});
