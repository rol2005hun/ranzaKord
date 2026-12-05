import type { SidebarMode } from '@/features/player/types/sidebar.types';
import type {
  VisualizerStyle,
  MinimalistBackgroundMode,
  SidebarBackgroundMode
} from '@/features/core/types/layout.types';

const RIGHT_SIDEBAR_DEFAULT_WIDTH = 300;
const RIGHT_SIDEBAR_MIN_WIDTH = 220;
const RIGHT_SIDEBAR_MAX_PERCENT = 0.3;

export const useLayoutStore = defineStore(
  'layout',
  () => {
    const isRightSidebarOpen = ref(true);
    const rightSidebarMode = ref<SidebarMode>('info');
    const cookieWidth = useCookie<string | null>('layout_rightSidebarWidth');
    const rightSidebarWidth = ref(
      cookieWidth.value ? Number(cookieWidth.value) : RIGHT_SIDEBAR_DEFAULT_WIDTH
    );

    watchDebounced(
      rightSidebarWidth,
      (val) => {
        const cookie = useCookie<string | null>('layout_rightSidebarWidth', { maxAge: 31536000 });
        cookie.value = String(val);
      },
      { debounce: 500 }
    );

    const isSettingsOpen = ref(false);

    const visualizerStyle = ref<VisualizerStyle>('circle');
    const isMinimalistView = ref(false);
    const isMinimalistControlsHidden = ref(false);
    const minimalistBackgroundMode = ref<MinimalistBackgroundMode>('visualizer');
    const sidebarBackgroundMode = ref<SidebarBackgroundMode>('visualizer');

    const isMobileLyricsOpen = ref(false);
    const isAddToPlaylistOpen = ref(false);
    const isMiniPlayer = ref(false);

    const MINI_PLAYER_WIDTH = 360;
    const MINI_PLAYER_HEIGHT = 140;

    function toggleRightSidebar() {
      isRightSidebarOpen.value = !isRightSidebarOpen.value;
    }

    function openRightSidebar(mode?: SidebarMode) {
      isRightSidebarOpen.value = true;
      if (mode) rightSidebarMode.value = mode;
    }

    function closeRightSidebar() {
      isRightSidebarOpen.value = false;
    }

    function setRightSidebarMode(mode: SidebarMode) {
      rightSidebarMode.value = mode;
    }

    function setRightSidebarWidth(width: number) {
      const maxWidth = window.innerWidth * RIGHT_SIDEBAR_MAX_PERCENT;
      rightSidebarWidth.value = Math.max(RIGHT_SIDEBAR_MIN_WIDTH, Math.min(width, maxWidth));
    }

    function toggleSettings() {
      isSettingsOpen.value = !isSettingsOpen.value;
    }

    function openSettings() {
      isSettingsOpen.value = true;
    }

    function closeSettings() {
      isSettingsOpen.value = false;
    }

    function setVisualizerStyle(style: VisualizerStyle) {
      visualizerStyle.value = style;
    }

    function setMinimalistBackgroundMode(mode: MinimalistBackgroundMode) {
      minimalistBackgroundMode.value = mode;
    }

    function setSidebarBackgroundMode(mode: SidebarBackgroundMode) {
      sidebarBackgroundMode.value = mode;
    }

    function toggleMinimalistView() {
      isMinimalistView.value = !isMinimalistView.value;
      if (!isMinimalistView.value) {
        isMinimalistControlsHidden.value = false;
      }
    }

    function setMinimalistControlsHidden(hidden: boolean) {
      isMinimalistControlsHidden.value = hidden;
    }

    function toggleMobileLyrics() {
      isMobileLyricsOpen.value = !isMobileLyricsOpen.value;
    }

    function closeMobileLyrics() {
      isMobileLyricsOpen.value = false;
    }

    function toggleAddToPlaylist() {
      isAddToPlaylistOpen.value = !isAddToPlaylistOpen.value;
    }

    function closeAddToPlaylist() {
      isAddToPlaylistOpen.value = false;
    }

    let wasMaximizedBeforeMini = false;

    async function toggleMiniPlayer() {
      if (!import.meta.client) return;
      try {
        const { getCurrentWindow, LogicalSize } = await import('@tauri-apps/api/window');
        const win = getCurrentWindow();
        if (isMiniPlayer.value) {
          await Promise.all([
            win.setAlwaysOnTop(false),
            win.setResizable(true),
            win.setSize(new LogicalSize(900, 650))
          ]);
          if (wasMaximizedBeforeMini) {
            wasMaximizedBeforeMini = false;
            if (typeof win.maximize === 'function') {
              await win.maximize();
            }
          }
          isMiniPlayer.value = false;
        } else {
          isMiniPlayer.value = true;
          if (typeof win.isMaximized === 'function' && (await win.isMaximized())) {
            wasMaximizedBeforeMini = true;
            if (typeof win.unmaximize === 'function') {
              await win.unmaximize();
            }
          }
          await Promise.all([
            win.setResizable(false),
            win.setSize(new LogicalSize(MINI_PLAYER_WIDTH, MINI_PLAYER_HEIGHT)),
            win.setAlwaysOnTop(true)
          ]);
        }
      } catch {
        // Not in Tauri context
      }
    }

    return {
      isRightSidebarOpen,
      rightSidebarMode,
      rightSidebarWidth,
      isSettingsOpen,
      visualizerStyle,
      isMinimalistView,
      isMinimalistControlsHidden,
      minimalistBackgroundMode,
      sidebarBackgroundMode,
      isMobileLyricsOpen,

      isAddToPlaylistOpen,
      toggleRightSidebar,
      openRightSidebar,
      closeRightSidebar,
      setRightSidebarMode,
      setRightSidebarWidth,
      toggleSettings,
      openSettings,
      closeSettings,
      setVisualizerStyle,
      setMinimalistBackgroundMode,
      setMinimalistControlsHidden,
      setSidebarBackgroundMode,
      toggleMinimalistView,

      toggleMobileLyrics,
      closeMobileLyrics,
      toggleAddToPlaylist,
      closeAddToPlaylist,
      isMiniPlayer,
      toggleMiniPlayer
    };
  },
  {
    persist: [
      {
        pick: [
          'isRightSidebarOpen',
          'rightSidebarMode',
          'visualizerStyle',
          'minimalistBackgroundMode',
          'sidebarBackgroundMode'
        ],

        storage: {
          getItem: (key) => {
            const cookie = useCookie<string | null>(key);
            return cookie.value;
          },
          setItem: (key, value) => {
            const cookie = useCookie<string | null>(key, { maxAge: 31536000 });
            cookie.value = value;
          }
        }
      }
    ]
  }
);
