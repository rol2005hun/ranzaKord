import type { Ref } from 'vue';

export interface PlayerBarMorph {
  isMorphing: Readonly<Ref<boolean>>;
  isDocked: Readonly<Ref<boolean>>;
  sync: () => void;
  refresh: () => void;
}
