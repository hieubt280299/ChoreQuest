import { MAX_SKILL_LEVEL, MAX_SKILLS_PER_CHARACTER, SKILL_POOL } from '../constants/gameRules';
import type { CharacterId, GameState } from '../types';
import { getLevelFromXp, skillPointsAvailable } from './calculations';

/**
 * Spends a skill point to learn a skill at level 1, or null if it can't be (no point, already learned, all slots used,
 * unknown skill). Gold Interest starts paying the day after `learnedOn`, the day the player learned it: the caller fixes
 * it before building the op, since the op may run again after midnight.
 */
export function learnSkillOnState(state: GameState, characterId: CharacterId, skillId: string, learnedOn: string): GameState | null {
  const character = state.characters[characterId];
  if (skillPointsAvailable(getLevelFromXp(character.xp), character.skills) < 1) return null;
  if (character.skills.some((skill) => skill.skillId === skillId)) return null;
  if (character.skills.length >= MAX_SKILLS_PER_CHARACTER) return null;
  if (!SKILL_POOL.some((skill) => skill.id === skillId)) return null;
  const interestStart = skillId === 'gold-interest' ? { interestOn: learnedOn } : {};
  return {
    ...state,
    characters: {
      ...state.characters,
      [characterId]: { ...character, ...interestStart, skills: [...character.skills, { skillId, level: 1 }] },
    },
  };
}

/**
 * Spends a skill point to raise a learned skill one level, or null if it can't be (not learned, maxed, no point). An
 * upgraded Gold Interest keeps its marker, so the next day pays at the new rate and cap.
 */
export function upgradeSkillOnState(state: GameState, characterId: CharacterId, skillId: string): GameState | null {
  const character = state.characters[characterId];
  const owned = character.skills.find((skill) => skill.skillId === skillId);
  if (!owned || owned.level >= MAX_SKILL_LEVEL) return null;
  if (skillPointsAvailable(getLevelFromXp(character.xp), character.skills) < 1) return null;
  return {
    ...state,
    characters: {
      ...state.characters,
      [characterId]: {
        ...character,
        skills: character.skills.map((skill) => (skill.skillId === skillId ? { ...skill, level: skill.level + 1 } : skill)),
      },
    },
  };
}
