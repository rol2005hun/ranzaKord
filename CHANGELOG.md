# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
