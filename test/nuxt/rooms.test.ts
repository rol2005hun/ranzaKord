import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import RoomPanel from '@/features/rooms/components/RoomPanel.vue';
import RoomSettingsFields from '@/features/rooms/components/RoomSettingsFields.vue';

import type { RoomState } from '#shared/types/room.types';

const room = vi.hoisted(() => ({
  updateSettings: vi.fn(),
  removeTrack: vi.fn(),
  react: vi.fn(),
  getInviteLink: vi.fn(() => 'https://example.com/room/KQ7M2P')
}));
mockNuxtImport('useRoom', () => () => room);

const toItem = (itemId: string, addedBy: string) => ({
  itemId,
  addedBy,
  isUpcoming: false,
  videoId: itemId,
  title: `Song ${itemId}`,
  artist: 'Artist',
  thumbnailUrl: '',
  durationSeconds: 100
});

const state: RoomState = {
  code: 'KQ7M2P',
  mode: 'host',
  maxMembers: 10,
  hostSub: 'host',
  members: [
    { sub: 'host', name: 'Anna', picture: '', isConnected: true },
    { sub: 'guest', name: 'Bela', picture: '', isConnected: false }
  ],
  queue: [toItem('a', 'host'), toItem('b', 'guest')],
  playback: { item: null, isPlaying: false, positionSeconds: 0, updatedAt: 0 },
  revision: 1,
  serverTime: 0
};

function enterAs(sub: string): void {
  useAuthStore().setUser({ sub, name: sub, email: '', hasAccess: true });
  useRoomStore().room = state;
}

describe('RoomPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useRoomStore().clear();
  });

  it('offers to open a room outside of one', async () => {
    const wrapper = await mountSuspended(RoomPanel);
    await wrapper.find('.room-panel__empty button').trigger('click');
    expect(useRoomStore().isStartOpen).toBe(true);
  });

  it('gives the host the settings and every remove button', async () => {
    enterAs('host');
    const wrapper = await mountSuspended(RoomPanel);
    expect(wrapper.text()).toContain('KQ7M2P');
    expect(wrapper.find('.room-settings').exists()).toBe(true);
    expect(wrapper.findAll('.room-panel__remove')).toHaveLength(2);
  });

  it('lets a guest remove only their own song', async () => {
    enterAs('guest');
    const wrapper = await mountSuspended(RoomPanel);
    expect(wrapper.find('.room-settings').exists()).toBe(false);
    const buttons = wrapper.findAll('.room-panel__remove');
    expect(buttons).toHaveLength(1);
    await buttons[0]?.trigger('click');
    expect(room.removeTrack).toHaveBeenCalledWith('b');
  });
});

describe('room reactions', () => {
  it('sends the chosen emoji', async () => {
    enterAs('guest');
    const wrapper = await mountSuspended(RoomPanel);
    await wrapper.findAll('.room-reactions__button')[1]?.trigger('click');
    expect(room.react).toHaveBeenCalledWith('🔥');
  });

  it('shows a reaction until its animation ends', () => {
    const store = useRoomStore();
    store.clear();
    store.addReaction({ id: 'r1', sub: 'host', emoji: '🔥' });
    expect(store.reactions).toHaveLength(1);
    store.removeReaction('r1');
    expect(store.reactions).toHaveLength(0);
  });
});

describe('RoomSettingsFields', () => {
  it('changes the mode and stops at the smallest size', async () => {
    const wrapper = await mountSuspended(RoomSettingsFields, {
      props: { mode: 'host', maxMembers: 3, minMembers: 3 }
    });
    await wrapper.findAll('.room-settings__mode')[1]?.trigger('click');
    const [fewer, more] = wrapper.findAll('.room-settings__step');
    expect(fewer?.attributes('disabled')).toBeDefined();
    await more?.trigger('click');
    expect(wrapper.emitted('change')).toEqual([[{ mode: 'everyone' }], [{ maxMembers: 4 }]]);
  });
});
