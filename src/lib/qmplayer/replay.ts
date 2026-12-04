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
