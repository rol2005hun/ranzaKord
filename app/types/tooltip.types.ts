import type { DeepReadonly, Ref } from 'vue';

export type TooltipPosition = 'top' | 'right' | 'bottom' | 'left';

export interface TooltipPlacement {
  x: number;
  y: number;
  position: TooltipPosition;
}

export interface GlobalTooltipState {
  visible: boolean;
  positioned: boolean;
  text: string;
  x: number;
  y: number;
  position: TooltipPosition;
}

export interface UseGlobalTooltipReturn {
  state: DeepReadonly<Ref<GlobalTooltipState>>;
  updatePlacement: (tooltipWidth: number, tooltipHeight: number) => void;
  hide: () => void;
  bindListeners: () => void;
  unbindListeners: () => void;
}

export type IconButtonVariant = 'ghost' | 'surface' | 'glass' | 'danger';

export type IconButtonSize = 'sm' | 'md' | 'lg';
