import type { ComponentType } from 'react';

/** Every theme's cabin scene shares one 120x54 pixel stage; the two heroes stand at the same spots. */
export const SCENE_W = 120;
export const SCENE_H = 54;
/**
 * Extra scenery on each side of the stage, seen only where the scene is wider than its height allows (wide screens). Draw
 * backgrounds from `SCENE_LEFT` over `SCENE_FULL_W`; keep what matters inside the stage, since phones never show the sides.
 */
export const SCENE_SIDE = 20;
export const SCENE_LEFT = -SCENE_SIDE;
export const SCENE_FULL_W = SCENE_W + SCENE_SIDE * 2;

export interface SceneProps {
  /** Local hour (0-23), for day/night touches. */
  hour: number;
}

/**
 * What a theme provides: the scene behind the heroes and (optionally) in front of them. Importing a theme
 * module also loads its CSS (palette and styles), so locked or unused themes stay out of the main bundle.
 */
export interface ThemeModule {
  SceneBack: ComponentType<SceneProps>;
  SceneFront?: ComponentType<SceneProps>;
  /** Accessible description of the scene. */
  sceneLabel: string;
}

export type DayPhase = 'night' | 'dawn' | 'day' | 'dusk';

/** The part of the day every scene follows. */
export function phaseFor(hour: number): DayPhase {
  if (hour >= 20 || hour < 5) return 'night';
  if (hour < 8) return 'dawn';
  return hour < 17 ? 'day' : 'dusk';
}

export type Sky = { sky: string; glow: string; night: boolean };

export function skyFor(hour: number): Sky {
  return SKIES[phaseFor(hour)];
}

const SKIES: Record<DayPhase, Sky> = {
  night: { sky: '#2d2a4a', glow: '#46406b', night: true },
  dawn: { sky: '#f2a86b', glow: '#f7c89a', night: false },
  day: { sky: '#8ec5e0', glow: '#bfe0ee', night: false },
  dusk: { sky: '#d9785a', glow: '#f2a86b', night: false },
};
