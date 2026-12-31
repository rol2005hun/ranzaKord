import type { StadiumPlayer } from '../types/stadium.types';

const FORMATION = [
  [110, 360],
  [290, 190],
  [260, 300],
  [260, 420],
  [290, 530],
  [450, 230],
  [420, 360],
  [450, 490],
  [580, 180],
  [560, 360],
  [580, 540]
] as const;

const PITCH_WIDTH = 1280;

function createTeam(name: string, shirt: string, isMirrored: boolean): StadiumPlayer[] {
  return FORMATION.map(([x, y], index) => ({
    id: `${name}-${index}`,
    x: isMirrored ? PITCH_WIDTH - x : x,
    y,
    shirt,
    delay: `${index * -0.7}s`,
    isMirrored
  }));
}

export const STADIUM_PLAYERS: StadiumPlayer[] = [
  ...createTeam('home', '#f4c430', false),
  ...createTeam('away', '#d3202c', true)
];
