import type { EffectScope } from 'vue';
import { effectScope } from 'vue';

import { getPlayerRemote } from '@/features/player/utils/playerRemote';

import {
  getDeckPosition,
  setDeckEndedListener,
  setEngineOutput,
  setMasterVolume,
  suspendEngine
} from '../utils/djEngine';

const POSITION_MS = 200;

let afterLeaving: EffectScope | null = null;

export function useDjSession() {
  const store = useDjStore();
  const library = useDjLibraryStore();
  const player = usePlayer();
  const playerStore = usePlayerStore();
  const playlistsStore = usePlaylistsStore();
  const dj = useDj();
  const autoMix = useDjAutoMix();
  const crate = useDjCrate();
  const { activeId } = useAudioOutput();

  function releaseWhenMusicStarts(): void {
    afterLeaving = effectScope(true);
    afterLeaving.run(() => {
      watch(
        () => playerStore.isPlaying,
        (isPlaying) => {
          if (!isPlaying) return;
          dj.unload('a');
          dj.unload('b');
          afterLeaving?.stop();
        }
      );
    });
  }

  useIntervalFn(() => {
    for (const id of ['a', 'b'] as const) {
      if (store.decks[id].isPlaying) store.decks[id].position = getDeckPosition(id);
    }
  }, POSITION_MS);

  watch(
    () => playerStore.isPlaying,
    (isPlaying) => {
      if (!isPlaying) return;
      if (!getPlayerRemote()) {
        player.pause();
        return;
      }
      autoMix.stop();
      dj.pauseAll();
    },
    { immediate: true }
  );

  watch(
    () => store.decks.a.status !== 'empty' || store.decks.b.status !== 'empty',
    (isUsed) => {
      if (!isUsed) return;
      dj.applyMixer();
      setMasterVolume(playerStore.volume);
      setEngineOutput(activeId.value).catch(() => {});
    }
  );

  watch(
    () => playerStore.volume,
    (volume) => setMasterVolume(volume)
  );

  watch(
    () => library.hasKeyLock,
    () => {
      dj.setSpeed('a');
      dj.setSpeed('b');
    }
  );

  watch(activeId, (id) => setEngineOutput(id).catch(() => {}));

  watch(crate.queueTracks, (tracks) => {
    if (store.sourceId === 'queue') store.setCrate(tracks);
  });

  watch(
    () => store.crateIds,
    (videoIds) => library.lookUp(videoIds)
  );

  onMounted(async () => {
    afterLeaving?.stop();
    setDeckEndedListener((id) => {
      store.decks[id].isPlaying = false;
      store.decks[id].position = 0;
      store.decks[id].loopBeats = 0;
    });
    await playlistsStore.fetchAll();
    const isKnown = crate.sources.value.some(({ value }) => value === store.sourceId);
    crate.loadSource(isKnown ? store.sourceId : 'queue');
  });

  onBeforeUnmount(() => {
    autoMix.stop();
    dj.pauseAll();
    suspendEngine();
    releaseWhenMusicStarts();
  });
}
