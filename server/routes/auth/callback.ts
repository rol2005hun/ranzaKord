import { sealSession } from 'h3';

import { UserModel } from '../../models/User';
import { sanitizeAuthSource } from '../../utils/origin';
import { getSessionConfig } from '../../utils/session';
import enLocale from '../../../app/features/auth/locales/en.json';
import huLocale from '../../../app/features/auth/locales/hu.json';

import type { OAuthTokenResponse, OAuthUser } from '../../types/auth.server.types';

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const query = getQuery(event);

  const error = query['error'] as string | undefined;
  if (error) {
    return sendRedirect(event, '/login', 302);
  }

  const code = query['code'] as string | undefined;
  const state = query['state'] as string | undefined;

  const { t } = useServerTranslation(event);

  if (!code || !state) {
    throw createError({ statusCode: 400, message: t('auth.errors.missingParams') });
  }

  const session = await useAppSession(event);

  if (session.data['oauthState'] !== state) {
    throw createError({ statusCode: 400, message: t('auth.errors.invalidState') });
  }

  const host = getRequestHeader(event, 'host');
  const protocol = host?.includes('localhost') || host?.match(/^\d{1,3}\./) ? 'http' : 'https';
  const redirectUri = `${protocol}://${host}/auth/callback`;

  const tokenResponse = await $fetch<OAuthTokenResponse>(
    `https://${config.ranzakonnectDomain}/api/oauth/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        client_id: config.ranzakonnectClientId as string,
        client_secret: config.ranzakonnectClientSecret as string
      }).toString()
    }
  );

  const userInfo = await $fetch<OAuthUser>(
    `https://${config.ranzakonnectDomain}/api/oauth/userinfo`,
    {
      headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
    }
  );

  const parsedRoles = Array.isArray(userInfo.roles)
    ? userInfo.roles
    : typeof userInfo.roles === 'string'
      ? userInfo.roles.split(',').map((r) => r.trim())
      : ['user'];

  const isAdminOrDev = parsedRoles.some((r: string) =>
    ['admin', 'developer', 'dev', 'ranzakreator'].includes(r.toLowerCase())
  );
  const existingUser = await UserModel.findOne({ sub: userInfo.sub });
  const hasAccess = existingUser ? Boolean(existingUser.hasAccess || isAdminOrDev) : isAdminOrDev;

  await UserModel.findOneAndUpdate(
    { sub: userInfo.sub },
    {
      sub: userInfo.sub,
      name: userInfo.name,
      email: userInfo.email,
      picture: userInfo.picture ?? '',
      roles: parsedRoles,
      hasAccess
    },
    { upsert: true, returnDocument: 'after' }
  );

  const authSource = sanitizeAuthSource(session.data['authSource']);
  const desktopAuth = session.data['desktopAuth'] as boolean | undefined;
  const rememberMe = session.data['rememberMe'] as boolean | undefined;

  await session.update({
    oauthState: null,
    authSource: null,
    desktopAuth: false,
    rememberMe,
    accessToken: 'valid',
    expiresAt: rememberMe
      ? Date.now() + 365 * 24 * 60 * 60 * 1000
      : Date.now() + (tokenResponse.expires_in || 86400) * 1000,
    user: {
      sub: userInfo.sub,
      name: userInfo.name,
      email: userInfo.email,
      picture: userInfo.picture ?? '',
      roles: parsedRoles
    }
  });

  const setCookieHeaders = getResponseHeader(event, 'set-cookie');
  if (setCookieHeaders && !rememberMe) {
    const cookies = Array.isArray(setCookieHeaders) ? setCookieHeaders : [setCookieHeaders];
    const newHeaders = cookies.map((c) =>
      typeof c === 'string'
        ? c.replace(/Max-Age=\d+;?\s*/i, '').replace(/Expires=[^;]+;?\s*/i, '')
        : c
    );
    setResponseHeader(event, 'set-cookie', newHeaders);
  }

  const sessionToken = await sealSession(event, getSessionConfig(event));

  const isTauriApp = desktopAuth || (authSource && authSource.includes('tauri.localhost'));

  if (isTauriApp) {
    const lang = (session.data['lang'] as string) || 'en';
    const localeObj = lang === 'hu' ? huLocale : enLocale;
    const tl = (key: 'successTitle' | 'successMessage' | 'closeWindow' | 'openAppManually') =>
      localeObj.callback[key];

    const rememberParam = rememberMe ? '1' : '0';
    const deepLinkUrl = `ranzakord://auth?token=${encodeURIComponent(sessionToken)}&remember=${rememberParam}`;
    const closeHintText =
      lang === 'hu'
        ? 'A böngésző tiltja az automatikus bezárást — zárd be nyugodtan a fület (Ctrl+W).'
        : 'Browser blocked auto-close — you can safely close this tab (Ctrl+W).';
    setResponseHeader(event, 'content-type', 'text/html; charset=utf-8');
    return `
      <!DOCTYPE html>
      <html lang="${lang}">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${tl('successTitle')} — ranzaKord</title>
        <style>
          :root {
            --color-bg: #09090f;
            --color-card: rgba(18, 18, 30, 0.78);
            --color-border: rgba(255, 255, 255, 0.08);
            --color-text-primary: #f4f4fa;
            --color-text-secondary: #9a9ab8;
            --color-primary: #a855f7;
            --color-accent: #ec4899;
            --color-indigo: #6366f1;
            --color-success: #22c55e;
            --radius-xl: 20px;
            --radius-lg: 12px;
          }
          * {
            box-sizing: border-box;
          }
          body {
            font-family: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100dvh;
            margin: 0;
            padding: 1.5rem;
            background-color: var(--color-bg);
            color: var(--color-text-primary);
            overflow: hidden;
            position: relative;
          }
          .bg-orbs {
            position: fixed;
            inset: 0;
            pointer-events: none;
            overflow: hidden;
            z-index: 0;
          }
          .orb {
            position: absolute;
            border-radius: 50%;
            filter: blur(80px);
            opacity: 0.55;
            animation: floatOrb 12s ease-in-out infinite alternate;
          }
          .orb-1 {
            width: 420px;
            height: 420px;
            background: radial-gradient(circle, rgba(168, 85, 247, 0.55) 0%, transparent 70%);
            top: -120px;
            left: -100px;
          }
          .orb-2 {
            width: 380px;
            height: 380px;
            background: radial-gradient(circle, rgba(236, 72, 153, 0.4) 0%, transparent 70%);
            bottom: -120px;
            right: -80px;
            animation-delay: -4s;
          }
          .orb-3 {
            width: 300px;
            height: 300px;
            background: radial-gradient(circle, rgba(99, 102, 241, 0.4) 0%, transparent 70%);
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            animation-delay: -8s;
          }
          @keyframes floatOrb {
            0% { transform: translate(0, 0) scale(1); }
            100% { transform: translate(30px, -25px) scale(1.1); }
          }
          .container {
            position: relative;
            z-index: 1;
            text-align: center;
            padding: 2.25rem 2rem;
            background: var(--color-card);
            backdrop-filter: blur(24px);
            -webkit-backdrop-filter: blur(24px);
            border-radius: var(--radius-xl);
            border: 1px solid var(--color-border);
            box-shadow:
              0 24px 64px rgba(0, 0, 0, 0.6),
              0 0 80px rgba(168, 85, 247, 0.12),
              inset 0 1px 0 rgba(255, 255, 255, 0.1);
            max-width: 420px;
            width: 100%;
            overflow: hidden;
            animation: cardIn 0.55s cubic-bezier(0.16, 1, 0.3, 1);
          }
          .container::before {
            content: '';
            position: absolute;
            top: 0;
            left: 15%;
            right: 15%;
            height: 2px;
            background: linear-gradient(90deg, transparent, #a855f7, #ec4899, #6366f1, transparent);
            opacity: 0.85;
          }
          @keyframes cardIn {
            from { opacity: 0; transform: translateY(18px) scale(0.97); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }
          .logo {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 0.5rem;
            font-size: 1.5rem;
            font-weight: 800;
            letter-spacing: -0.3px;
            margin-bottom: 1.75rem;
          }
          .logo-icon {
            width: 24px;
            height: 24px;
            color: var(--color-primary);
            animation: notePulse 2.5s ease-in-out infinite;
          }
          @keyframes notePulse {
            0%, 100% { transform: scale(1); opacity: 0.9; }
            50% { transform: scale(1.1); opacity: 1; }
          }
          .logo .ranza {
            color: var(--color-text-primary);
            text-shadow: 0 2px 12px rgba(0, 0, 0, 0.6);
          }
          .logo .kord {
            background: linear-gradient(135deg, #a855f7 0%, #ec4899 50%, #6366f1 100%);
            background-clip: text;
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
          }
          .success-badge {
            position: relative;
            width: 76px;
            height: 76px;
            margin: 0 auto 1.5rem;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .success-ring {
            position: absolute;
            inset: 0;
            border-radius: 50%;
            border: 1.5px solid rgba(34, 197, 94, 0.45);
            animation: ripple 2.6s cubic-bezier(0.2, 0.8, 0.4, 1) infinite;
          }
          .success-ring-2 {
            animation-delay: 1.3s;
          }
          @keyframes ripple {
            0% { transform: scale(0.85); opacity: 0.85; }
            100% { transform: scale(1.7); opacity: 0; }
          }
          .success-circle {
            width: 64px;
            height: 64px;
            border-radius: 50%;
            background: linear-gradient(135deg, rgba(34, 197, 94, 0.2), rgba(168, 85, 247, 0.18));
            border: 1.5px solid rgba(34, 197, 94, 0.55);
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 0 28px rgba(34, 197, 94, 0.25);
            position: relative;
            z-index: 1;
          }
          .success-check {
            width: 30px;
            height: 30px;
            color: #4ade80;
            stroke-dasharray: 48;
            stroke-dashoffset: 48;
            animation: drawCheck 0.6s 0.15s cubic-bezier(0.65, 0, 0.45, 1) forwards;
          }
          @keyframes drawCheck {
            to { stroke-dashoffset: 0; }
          }
          h1 {
            margin: 0 0 0.5rem 0;
            font-size: 1.5rem;
            font-weight: 700;
            letter-spacing: -0.02em;
            color: var(--color-text-primary);
          }
          .subtitle {
            margin: 0 0 1.75rem 0;
            color: var(--color-text-secondary);
            line-height: 1.55;
            font-size: 0.9375rem;
          }
          .actions {
            display: flex;
            flex-direction: column;
            gap: 0.65rem;
          }
          .btn-primary {
            background: linear-gradient(135deg, #9333ea 0%, #6366f1 100%);
            color: #ffffff;
            border: 1px solid rgba(255, 255, 255, 0.14);
            padding: 0.875rem 1.5rem;
            border-radius: var(--radius-lg);
            font-size: 0.95rem;
            cursor: pointer;
            transition: transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease;
            width: 100%;
            font-weight: 600;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 0.5rem;
            box-shadow: 0 6px 20px rgba(147, 51, 234, 0.35);
          }
          .btn-primary:hover {
            transform: translateY(-1px);
            filter: brightness(1.08);
            box-shadow: 0 8px 26px rgba(147, 51, 234, 0.5);
          }
          .btn-primary:active {
            transform: translateY(0);
          }
          .btn-secondary {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 0.5rem;
            padding: 0.75rem 1.125rem;
            border-radius: var(--radius-lg);
            font-size: 0.8125rem;
            line-height: 1.35;
            font-weight: 500;
            color: var(--color-text-secondary);
            background: rgba(255, 255, 255, 0.04);
            border: 1px solid var(--color-border);
            text-decoration: none;
            transition: background 0.18s ease, color 0.18s ease, border-color 0.18s ease;
          }
          .btn-secondary svg {
            flex-shrink: 0;
          }
          .btn-secondary:hover {
            background: rgba(255, 255, 255, 0.08);
            border-color: rgba(255, 255, 255, 0.18);
            color: var(--color-text-primary);
          }
          .close-hint {
            margin: 0;
            max-height: 0;
            overflow: hidden;
            font-size: 0.8rem;
            line-height: 1.4;
            color: #c084fc;
            opacity: 0;
            transform: translateY(4px);
            transition:
              opacity 0.25s ease,
              transform 0.25s ease,
              max-height 0.25s ease,
              margin-top 0.25s ease;
          }
          .close-hint.visible {
            margin-top: 0.9rem;
            max-height: 4rem;
            opacity: 1;
            transform: translateY(0);
          }
        </style>
      </head>
      <body>
        <div class="bg-orbs" aria-hidden="true">
          <div class="orb orb-1"></div>
          <div class="orb orb-2"></div>
          <div class="orb orb-3"></div>
        </div>
        <div class="container">
          <div class="logo">
            <svg class="logo-icon" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
              <path d="M212.92 17.69a8 8 0 0 0-6.86-1.45l-128 32A8 8 0 0 0 72 56v118.1a36 36 0 1 0 16 29.9V110.25l112-28v59.85a36 36 0 1 0 16 29.9V24a8 8 0 0 0-3.08-6.31"/>
            </svg>
            <div><span class="ranza">ranza</span><span class="kord">Kord</span></div>
          </div>

          <div class="success-badge" aria-hidden="true">
            <div class="success-ring"></div>
            <div class="success-ring success-ring-2"></div>
            <div class="success-circle">
              <svg class="success-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
            </div>
          </div>

          <h1>${tl('successTitle')}</h1>
          <p class="subtitle">${tl('successMessage')}</p>

          <div class="actions">
            <button type="button" class="btn-primary" id="close-btn">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
              ${tl('closeWindow')}
            </button>
            <a class="btn-secondary" href="${deepLinkUrl}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                <polyline points="15 3 21 3 21 9"></polyline>
                <line x1="10" y1="14" x2="21" y2="3"></line>
              </svg>
              ${tl('openAppManually')}
            </a>
          </div>

          <p class="close-hint" id="close-hint" role="status" aria-live="polite">${closeHintText}</p>
        </div>
        <script>
          function tryCloseWindow() {
            window.close();
            try {
              var win = window.open('', '_self');
              if (win) win.close();
            } catch (e) {}
            setTimeout(function() {
              if (!window.closed) {
                var hint = document.getElementById('close-hint');
                if (hint) hint.classList.add('visible');
              }
            }, 150);
          }

          window.onload = function() {
            var closeBtn = document.getElementById('close-btn');
            if (closeBtn) {
              closeBtn.addEventListener('click', tryCloseWindow);
            }
            window.location.href = "${deepLinkUrl}";
            document.addEventListener("visibilitychange", function() {
              if (document.visibilityState === "hidden") {
                window.close();
              }
            });
          };
        </script>
      </body>
      </html>
    `;
  }

  const redirectUrl =
    authSource && !authSource.includes('tauri.localhost')
      ? `${authSource}/auth/save-token?token=${encodeURIComponent(sessionToken)}&remember=${rememberMe ? '1' : '0'}`
      : `/auth/save-token?token=${encodeURIComponent(sessionToken)}&remember=${rememberMe ? '1' : '0'}`;

  return sendRedirect(event, redirectUrl, 302);
});
