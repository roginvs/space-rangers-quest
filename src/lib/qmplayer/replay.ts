import { createHash } from "crypto";
import { writeQmm } from "../qmwriter";
import { DEFAULT_RUS_PLAYER } from "./player";
import { GameState, getUIState, initGame, performJump, Quest } from "./funcs";

/**
 * Rebuilds a game by replaying aleaSeed + jumps on the given quest.
 * If a jump is no longer available, stops at the last valid state.
 */
export function initGameFromLog(
  quest: Quest,
  aleaSeed: string,
  performedJumps: ReadonlyArray<{ jumpId: number; dateUnix?: number }>,
): GameState {
  let gameState = initGame(quest, aleaSeed);

  for (const step of performedJumps) {
    const uiState = getUIState(quest, gameState, DEFAULT_RUS_PLAYER);
    const choice = uiState.choices.find((x) => x.jumpId === step.jumpId);
    if (!choice) {
      console.warn(
        `initGameFromLog: jumpId=${step.jumpId} is not present in choices after ${gameState.performedJumps.length} jumps, stopping`,
      );
      break;
    }
    if (!choice.active) {
      console.warn(
        `initGameFromLog: jumpId=${step.jumpId} is not active after ${gameState.performedJumps.length} jumps, stopping`,
      );
      break;
    }
    const dateUnix = step.dateUnix !== undefined ? step.dateUnix : new Date().getTime();
    gameState = performJump(step.jumpId, quest, gameState, dateUnix, false);
  }
  return gameState;
}

export type SavedGame = GameState & { questHash?: string };

const questHashCache = new WeakMap<object, string>();

/** SHA-256 of the canonical .qmm bytes from writeQmm. */
export function getQuestHash(quest: Quest): string {
  const cached = questHashCache.get(quest);
  if (cached !== undefined) {
    return cached;
  }
  const hash = createHash("sha256").update(writeQmm(quest)).digest("hex");
  questHashCache.set(quest, hash);
  return hash;
}

export function attachQuestHash(quest: Quest, state: GameState): SavedGame {
  return { ...state, questHash: getQuestHash(quest) };
}

/**
 * If the save has the same quest hash as the current quest, returns the stored
 * state as-is. If the hash is missing (old saves) or different, replays jumps.
 */
export function restoreSavedGame(quest: Quest, saved: SavedGame): GameState {
  if (saved.questHash !== undefined && saved.questHash === getQuestHash(quest)) {
    const { questHash, ...state } = saved;
    return state;
  }
  return initGameFromLog(quest, saved.aleaSeed, saved.performedJumps);
}
