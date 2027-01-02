# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.0] - 2027-01-02

### Added

- **New Design**: Every page, dialog and the splash screen was rebuilt around independent layout, theme, accent and decoration settings with live previews, including the new Glass layout with a cover-colored backdrop.
- **DJ Deck**: Two decks with waveforms, beat sync, cue points, loops, an equalizer, filters and a crossfader, with layouts for wide screens and phones.
- **AI DJ**: Mixes a playlist on its own with seven transitions (bass swap, loop out, filter fade, drop, smooth fade, echo out, vinyl brake). Every move is listed and highlighted, and any control can be taken over at any time.
- **DJ Suggestions**: Up to three known tracks that fit the playing one by tempo, key and energy. Track analysis results are shared between users through the new `/api/dj` endpoints, without storing who played them.
- **DJ Search**: Any song can be found and loaded from the deck, and long playlists load in pages while scrolling.
- **DJ Order**: Songs can be lined up in a list that is reordered by dragging or with the arrow keys. The AI DJ plays them first, in that order.
- **DJ Effects**: The AI DJ cuts the bass before a drop, sweeps the filter or adds an echo up to three times in a song. Can be turned off on the deck.
- **DJ Song Choice & Pitch**: The AI DJ prefers songs that fit by tempo and key, changes songs on phrase boundaries, and keeps the original pitch when it changes the speed. Keeping the pitch can be turned off on the deck.
- **Full Text on Hover**: Any text that the app shortens shows its full length in a tooltip.
- **Listen Together**: Shared rooms with a common queue, synchronized playback, host or everyone control, invite links and emoji reactions.
- **Friends**: People who follow each other see the current song in the side panel and on profiles, and can join or invite each other to a room. Can be turned off in the account settings.
- **New for You**: Albums and singles from the last 90 days by the most played artists, with a marker for unseen releases.
- **Smart Radio**: Similar songs are ranked by listening history, never repeat, and artists skipped twice drop out. A radio can be started from the current song.
- **Weekly Recap**: Listening time, favorite artist, song of the week and new discovery on the home page, with artist photos that start their music.
- **Lyrics Images**: Up to six lines can be saved or shared as a story-sized picture.
- **Wrapped Story**: Wrapped was rebuilt as an interactive full-screen story.
- **Imports & Downloads**: Full Spotify playlist imports with verified matches, whole album downloads and downloading popular songs.
- **Audio Output Picker**: Choose the playback device where the platform supports it.
- **Seasonal Decorations**: Christmas and football ornaments appear only in their season, Walker is available all year.
- **Local Streaming**: The Windows app streams directly from YouTube when possible.

### Changed

- **Performance**: Overlays load on demand, the queue moved to IndexedDB, database reads and caches were reduced, the logo shrank, and listeners of the same song share audio chunks on the server.
- **Song Options**: Search results can be played next, queued, downloaded, turned into a radio or opened at the artist.
- **Search**: The overview fills the screen width, shows more songs, artists and albums, links to each category, and categories list up to twice as many results. Official songs come first, videos and remixes have their own section and category, plain YouTube channels are listed apart from artists, and podcasts are left out.
- **DJ Deck Takeover**: Opening the deck stops the player, except in a shared room. Media keys, global shortcuts, taskbar buttons, the Android notification and Discord follow the deck while it is open.
- **DJ Track List**: Songs link to YouTube Music and artists to their page, search sections can be collapsed, decks show the cover, and saved track analysis is reused when a song is loaded.
- **Loading Skeletons**: Track lists, the sidebar and the DJ track list draw only as many placeholder rows as fit on the screen.
- **Player**: The bar turns into the artist section bar on scroll, one button opens the side panel, and the equalizer preset is a dropdown.
- **Artist Details**: Redesigned artist panel in the player.
- **In-App Changelog**: Rewritten for listeners.

### Removed

- **Old Themes**: The dark, ocean, rose and future themes are gone. Saved choices are moved to the new appearance settings.

### Fixed

- **Playback**: Crossfaded tracks are counted, repeat one works with crossfade, refused visitor IDs are replaced, and whole stream links are verified.
- **Statistics**: Listening reports are validated, days follow Budapest time, and yearly stats stay correct after replays.
- **Wrapped**: Closing it fades out right away instead of freezing for half a second.
- **Interface**: The Christmas slider no longer looks filled at the start of a song, loading skeletons follow the phone layout, the search bar no longer moves the window, and settings use a single scrollbar.
- **Android**: Fixed the in-app update flow in release builds.

### Security

- Member endpoints require app access, audio streams require a signed ticket, the server refuses to start without a private session secret, and `netlify.app` origins are no longer trusted.
- Updated vulnerable packages.

## [0.2.2-alpha.6] - 2026-12-28

### Added

- **Artist Concerts Fallbacks**: Added rate-limited MusicBrainz and `setlist.fm` fallbacks (with `NUXT_SETLIST_FM_API_KEY` env config and warning logs) when RapidAPI concert lookups are unavailable or quota-limited.
- **Seasonal Christmas Animation**: Integrated the external scheduled Christmas greeting script (`https://ranzak.dev/merry-xmas.js`).

### Changed

- **Compact Mobile Layout**: Reworked the `MusicPage` hero header on mobile into a sleek horizontal layout (`72×72` cover beside title/meta, inline search bar next to a compact `44×44` play button and menu), compacted the user profile hero card with a 2-column mobile playlists grid, and wrapped the Wrapped hero meta cleanly on narrow screens.
- **Env & Tooling Cleanup**: Tidied `.env.example` / `.env.vps.example` and renamed the release script to `bumpp`.

### Fixed

- **Mobile Settings Modal & Navbar**: Fixed the `SettingsModal` mobile header/close button (`36×36`), `100dvh` height, and safe-area insets; matched `--player-height` to the responsive mobile player bar height; removed trailing empty padding in `SearchInput` when no clear button is shown; and moved the mobile download action into the user dropdown menu.
- **Mobile Player Skeleton**: Fixed the `PlayerBar` skeleton layout by rendering two separate circular action skeletons and preventing the title/artist bars from overlapping or collapsing on narrow screens.
- **Production Build Type Safety**: Cast `rapidapiKey` and `setlistFmApiKey` runtime config values to `string` in `server/api/artist-extras.get.ts` to prevent `TS2339` build errors in production.

## [0.2.2-alpha.5] - 2026-12-24

### Added

- **Native Android In-App APK Updater**: Added an `AndroidUpdater` Kotlin bridge with `REQUEST_INSTALL_PACKAGES` and `FileProvider` support to download APKs with live progress inside `UpdateModal` and launch the native Android installer directly (keeping browser download fallback for older APKs).
- **Floating Web Update Banner**: Replaced the desktop-style software update modal on web with a sleek floating `AppWebUpdateToast` notification banner and direct navbar update action.
- **Default Equalizer Preset**: Added a new 10-band Default equalizer preset (`-2 / -1 / -1 / -2 / 0 / +1 / +2 / +2 / +1 / +1 dB`) enabled by default with `0.5 dB` slider precision.
- **Stream Debug Headers**: Exposed `X-Selected-Client`, `X-Selected-Itag`, and `X-Selected-Drc` response headers on `/api/stream` (including CORS `Access-Control-Expose-Headers`).

### Changed

- **Audio Signal Chain & Quality**: Added automatic `eqPreampNode` headroom scaling to prevent clipping on positive EQ boosts, switched the outer EQ bands (`32 Hz`, `16 kHz`) to `lowshelf` / `highshelf`, deprioritized DRC (`is_drc: true`) audio formats in favor of clean streams, and prioritized Opus `itag 774`.
- **Dependencies & Cleanup**: Updated project dependencies (including `sass` 2.x and `ssh2` 2.x) and removed ineffective dynamic imports in the player.

### Fixed

- **Spatial Audio HRTF Bypass**: Bypassed the `HRTF` `PannerNode` with strict `0`/`1` dry/wet gain switching when Spatial Audio is disabled, eliminating mono downmixing, muffled highs, and comb-filtering phase artifacts.
- **Streaming & Recovery Reliability**: Raced WebPO-compatible clients (`MWEB`, `WEB`, `YTMUSIC`, `TV_SIMPLY`, `TV_EMBEDDED`, `WEB_CREATOR`, `IOS`, `VISIONOS`) with matched `visitorData` on fallback, pinned Node networking to IPv4, stopped BotGuard from overwriting stored `visitor_data`, cleared `streamCache` on credential reset, auto-reset stale `TV` sessions, stopped aborted requests from poisoning the cache, added failed-discovery negative caching, sliced `200` upstream responses for range requests, added up to 3 transient network retries with backoff and broken crossfade preload recovery, and silenced non-fatal retry/probe console logs.
- **Music Video Stability**: Prevented buffering sync seek storms (`1.0s` drift threshold, `2s` cooldown, skipping seeks while buffering/seeking) and added 3× delayed retries on video errors in both `MinimalistView` and `PlayerRightSidebar`.
- **Future Theme & Service Worker**: Fixed Future theme navbar download button hover contrast, centered the Daily Mix card play button, ignored non-`http(s)` requests in `sw.js`, and disabled service worker caching in local dev mode.

## [0.2.2-alpha.4] - 2026-12-18

### Added

- **Wrapped Story & Rich Listening Analytics**: Expanded ranzaKord Wrapped with `ListenEvent` tracking, listening rhythm and streak stats, time-of-day personas, seasonal breakdowns, binge records, Music Twin compatibility matching, and clickable artists on both sides of the dashboard.
- **Dynamic (Hi-Fi) Equalizer Preset**: Added a new balanced 10-band Hi-Fi EQ preset (`+3 / +4 / +2 / -1 / 0 / +1 / +2 / +3 / +3 / +2 dB`) in Audio Settings.
- **Minimalist View Auto-Hide Titlebar**: Automatically hides the desktop window titlebar alongside Minimalist View controls on idle inactivity and restores controls reliably.

### Changed

- **Performance & Memory Audit**: Eliminated Home page lag by stopping idle 60fps `--audio-bass` CSS updates and hidden canvas rAF loops, removing 4x/sec full-queue `localStorage` serialization, deduplicating `usePlayer()` watchers/computeds, switching playlist membership checks to `Set` lookups, bounding client/server/Nitro LRU caches, parallelizing Home discovery `getUpNext` batches, adding MongoDB indexes/TTLs, and caching Windows taskbar COM interfaces.
- **Home Slider Whole-Card Sizing**: Dynamically sized Home slider cards to fit exact whole columns in the viewport without edge clipping.
- **Updater Markdown Notes**: Formatted release notes inside the update modal using clean markdown rendering.

### Fixed

- **Streaming & Playback Reliability**: Buffered and verified 1 MB range chunks in `/api/stream` before sending headers to prevent `MEDIA_ERR_NETWORK` / `PIPELINE_ERROR_READ` dropouts, prioritized audio-only formats over combined `video/mp4`, added `Cache-Control: no-store` headers, fixed crossfade `0:00` duration, paused stale audio elements, added transient network recovery without retry loops, and expanded playback error console diagnostics.
- **Auth, SSR & Web Update**: Deferred `localStorage` auth restoration until after SSR hydration to eliminate `auth-layout` / `music` hydration mismatches, prevented Tauri refresh login flashes, and fixed web app update handling.
- **Tauri Desktop Permissions & Lifecycle**: Granted explicit `global-shortcut:allow-*` permissions, fixed shortcut registration/cleanup serialization, and added Discord RPC reconnect cooldowns and clean shutdown.

## [0.2.2-alpha.3] - 2026-12-05

### Added

- **Minimalist View Auto-Hide Controls**: Automatically hides all Minimalist View controls after idle mouse inactivity across visualizer, ambient, and music video modes (while keeping open lyrics visible), with smooth fade transitions.
- **Skeleton Loaders with Static Labels**: Replaced the ranzaKord Wrapped loading spinner with a layout-matching skeleton loader and updated both Wrapped and Stream Stats skeletons to render static titles, icons, labels, ranks, and table headers immediately while only dynamic values load.

### Changed

- **Light, Ocean & Rose Themes**: Refined all three light themes with softer eye-friendly surfaces, balanced neutral text contrast, subtle hairline borders, and theme-aware `--shadow-*` card elevations, plus dimmed inactive lyrics lines in the right sidebar.
- **Wrapped Artist Image Loading**: Fetched top artist images in parallel instead of sequentially so artist avatars load together.
- **UI Spacing & Resize Handles**: Tightened top-right control spacing in Minimalist View, removed excessive bottom spacing on playlist and artist pages, vertically centered track list headers, and made left/right sidebar resize handles thinner (`4px`) with cursor-only feedback.
- **Roadmap Cleanup**: Removed the completed Detailed Artist Info item from the roadmap.

### Fixed

- **Theme Sync & Custom Color Picker**: Fixed `settings-sync.client.ts` overwriting local theme changes with stale server settings (which reverted to `Future` and re-enabled adaptive theme when picking a custom color) and ensured `setCustomColor` disables adaptive mode.
- **Future Theme Sticky Headers & Lyrics**: Made sticky track list headers opaque in the Future theme to prevent overlapping scrolled rows and sharpened top lyrics lines.
- **Tauri Android Build**: Scoped the `updater:default` capability to desktop platforms (`windows`, `macOS`, `linux`) so Android release builds compile cleanly.

## [0.2.2-alpha.1] - 2026-12-04

### Added

- **Future Theme**: Introduced the new modern dark glass theme (`Future` / `Jövő`) featuring an editorial full-bleed hero, horizontal Daily Mix cards, portrait Radio posters, frameless artwork cards, a flush Spotify-layout player bar, and GPU-optimized animations.
- **Auto-Updater (Tauri & PWA)**: Implemented automatic update checking, release notes modal, and in-app updates for both Tauri desktop and PWA clients.
- **Windows Taskbar Media Controls**: Added native Windows taskbar thumbnail buttons (Play/Pause, Previous, Next, Shuffle, Repeat, and animated loading spinner) in the Tauri desktop app.
- **Minimalist View Artist Insights & Concerts**: Added a scroll-reveal artist insights panel inside Minimalist View with auto-translated Wikipedia bios (with original-text toggle), multi-artist switcher, top tracks with active playback indicators, progressive skeletons, and upcoming concert dates.
- **MiniPlayer Volume & Pin Controls**: Added a volume slider, always-on-top pin toggle, horizontal breathing room, and smooth lag-free fade transitions to the desktop MiniPlayer.
- **Minimalist View & Fullscreen Improvements**: Renamed Fullscreen Visualizer to Minimalist View, separated Minimalist View and native fullscreen buttons in the player bar, added a visualizer style dropdown selector, and added automatic visualizer fallback when no music video is available.
- **Tauri Titlebar & History Navigation**: Added back/forward navigation buttons in the navbar, dynamic page titles with icons/avatars in the Tauri titlebar, maximized default window startup, and neutral window controls with red close hover.
- **YouTube DB Config Management**: Added per-record delete buttons (`Cookies`, `PO Token`, `Visitor Data`, `Google Account`) directly in the YouTube & Server status panel with immediate Innertube cache reset.
- **Artist & Album Page Enhancements**: Added a slidable artist discography album carousel and track thumbnails, play counts, and offline download actions on album pages.
- **Annual Wrapped & Leaderboard**: Expanded Wrapped stats with an overview and community leaderboard, automatically enabled every January with previous year's data.
- **Global Unified Tooltip System**: Added a unified custom `<AppGlobalTooltip>` / `<AppTooltip>` system across all icon controls and buttons, replacing native browser tooltips.
- **Offline Startup & Image Retry**: Persisted cached user state and preloaded offline route chunks for offline startup, plus automatic retry on rate-limited remote images.

### Changed

- **Parallel Stream Resolution & Video Quality**: Race all YouTube stream clients in parallel with per-candidate latency metrics and prioritize 1080p/1440p higher-bitrate streams for music videos.
- **Unified Search Input Component**: Extracted duplicate search bars from the navbar, playlist, album, and artist pages into a single shared `<AppSearchInput>` component.
- **Inline Player Controls & Responsive Layout**: Removed the three-dot extra menu to expose player bar actions inline, centered playback controls on wide screens, vertically centered track actions in Minimalist View, and improved narrow/mobile responsive stacking.
- **Smooth Global Modal Animations**: Upgraded modal open and close transitions across all themes to continuous GPU-composited `opacity` and `transform` animations without layout reflow stutter.
- **Faster Navigation & Dependencies**: Preloaded app route chunks, deferred client auth fetches until after hydration, refined the About card layout with localized roadmap badges, and upgraded dependencies including Tauri 2.13 crates.

### Fixed

- **Playlist In-Page Search Re-render**: Prevented searching or sorting inside a playlist from unmounting the header, buttons, and search bar or flashing the full-page skeleton while refetching tracks.
- **Streaming & Innertube Reliability**: Fixed iOS 1MB range validation with 403 multi-client retries, prevented music video loading states from getting stuck, avoided passing orphaned `visitorData` without a matching `poToken`, and cleared all cached Innertube instances on credential updates or deletions.
- **Search, Artist & Album Fixes**: Fixed missing artist profile images, YouTube channel fallback resolution, track durations misparsed as artist names, stale artist album cache, Nitro cache key path length limits, and horizontal title overflow.
- **Theme, Equalizer & UI Fixes**: Centered equalizer slider thumbs in Christmas and World Cup 2026 themes, prevented home slider card hover clipping, dismissed tooltips on touch tap/click, and prevented stale Discord RPC states on rapid play/pause toggles.
- **Tauri & Accessibility Fixes**: Fixed global titlebar offset, window resize listener, fullscreen permissions, reload listener/shortcut cleanup, external link opening via Tauri opener plugin, duplicate drag double-click handler, unique overlay landmarks, and tooltip contrast checks.

## [0.2.1-alpha.1] - 2026-11-30

### Added

- **Tauri Waiting & Redesigned OAuth Callback**: Added a dedicated Tauri browser sign-in waiting view on the login page and redesigned the external OAuth callback page with glassmorphic visuals, floating orbs, success animation, and a browser tab close fallback hint.
- **Paused Discord Rich Presence**: Added a paused Discord RPC status featuring a pause badge icon and current/total playback position indicator (`⏸ mm:ss / mm:ss`).
- **Compact Desktop Player Controls**: Grouped extra player bar controls (MiniPlayer, Sleep Timer, Visualizer, Karaoke, Lyrics) into the popover menu positioned on the left side of the volume slider on desktop as well.

### Changed

- **Discord RPC Latency**: Moved Discord IPC calls to a dedicated non-blocking Rust worker thread and removed the 2-second frontend throttle on track changes, play/pause, and seek events.
- **Login Page Styling**: Updated the login logo to match the split-color `ranzaKord` branding and fixed layout overflow/responsiveness on smaller windows.
- **Download Button Tooltip**: Replaced the native `title` attribute on `DownloadButton` with `<AppTooltip>` for consistent tooltip styling.

### Fixed

- **MiniPlayer Titlebar & Corners**: Hid the main desktop titlebar while in MiniPlayer mode so it no longer overlaps the MiniPlayer header, and removed extra `border-radius` causing corner bleed artifacts.

## [0.2.0-alpha.2] - 2026-11-20

### Added

- **Stream Speed Analytics**: Added developer dashboard (`/stream-stats`) tracking YouTube client resolution latency, cache hit performance, and server-side paginated logs.
- **Playback Persistence**: Automatically save and restore the last played track and timestamp across restarts via cookie, localStorage, and database.
- **Search Fallback for Lyrics**: Added LRCLIB search fallback and metadata title cleaning to retrieve synced lyrics even when YouTube titles duplicate artist names.
- **SponsorBlock Integration**: Automatically skip non-music segments (intros, dialogues, and outros) in YouTube tracks using the SponsorBlock crowdsourced API, with visual markers on the progress seekbar.

### Fixed

- **Play Button Loading State**: Fixed invisible loading spinner inside primary play buttons by ensuring proper contrast foreground color.
- **Tracklist Loading State**: Display loading spinner immediately on track rows during buffering instead of prematurely animating the sound wave indicator.
- **Playback Error Feedback**: Display informative toast error notifications when audio streams fail to load or playback encounters an error.
- **Range 416 Audio Issues**: Resolved partial content Range 416 issues and improved client stream isolation.
- **Tauri Desktop CORS & API Resolution**: Added 204 No Content for preflight requests and fallback to production API in Tauri desktop apps.

## [0.2.0-alpha.1] - 2026-11-12

### Added

- **Christmas Holiday Theme**: New festive theme featuring falling snow animations, Santa hat branding, holiday recommendations on the home dashboard, and customized snowflake seekbar thumbs (`#7ea7b12`).
- **Music Video Mode**: Added YouTube music video playback support inside the fullscreen visualizer mode.
- **Color Conversion Utilities**: Added bidirectional HSL/HEX color conversion functions with contrast calculation.

### Fixed

- **Adaptive Theme Contrast**: Calibrated primary accent lightness and saturation to guarantee high contrast and WCAG readability against dark surfaces.
- **Player Bar Snow Positioning**: Aligned the decorative snow overlay snug to the top border of the player bar.
- **Playlist Modal Layout**: Redesigned the cover image in the playlist create/edit modal to match the full height of the adjacent form fields (230x230px).
- **Player & Visualizer Slider Centering**: Fixed thumb vertical centering and minimum position alignment across progress and volume sliders.
- **Localization**: Localized privacy settings, show original lyrics action, and menu translation keys for both English and Hungarian locales.
- **Layout & Sidebar**: Removed obsolete margin and border-radius on the left navigation sidebar for a seamless edge-to-edge design.
- **Streaming & Server**: Authenticated YouTube Innertube instance globally to avoid bot detection and improved session cookie generation.

### Changed

- Updated dependencies and pnpm workspace configuration for Nuxt 4 and Tauri v2.

## [0.1.0-alpha.2] - 2026-07-12

### Fixed

- Private user profile visibility and security checks.
- Tauri Android and mobile icon generation.
- Sitemap generation zeroRuntime configuration.
- Extended unit and integration tests.

## [0.1.0-alpha.1] - 2026-07-11

### Added

- Public user profiles.
- Public and private playlist settings.
- Dynamic adaptive theme support based on track artwork.
- Built-in Equalizer (EQ).
- Collaborative playlists with multi-user editing.
- Improved playback queue management.
- Offline demo mode.
- In-app changelog and roadmap in settings.
- Comprehensive UI overhaul and performance optimizations.
