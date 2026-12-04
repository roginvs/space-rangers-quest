import { parse, LocationId } from "../lib/qmreader";

import * as fs from "fs";
import * as assert from "assert";
import "mocha";

import {
  GameState,
  initGame,
  performJump,
  validateWinningLog,
  getGameLog,
  JUMP_I_AGREE,
  JUMP_GO_BACK_TO_SHIP,
} from "../lib/qmplayer";
import { getUIState, Quest } from "../lib/qmplayer/funcs";
import { DEFAULT_RUS_PLAYER } from "../lib/qmplayer/player";
import { initGameFromLog } from "../lib/qmplayer/replay";

const MY_SEED1 = "someseed";

const date1 = new Date("2018-07-22T22:20:36.761Z").getTime();

function playToWin(quest: Quest): GameState {
  let state = initGame(quest, MY_SEED1);
  state = performJump(JUMP_I_AGREE, quest, state, date1);
  state = performJump(2, quest, state, date1);
  state = performJump(3, quest, state, date1);
  state = performJump(6, quest, state, date1);
  state = performJump(JUMP_GO_BACK_TO_SHIP, quest, state, date1);
  return state;
}

function addUnusedLocation(quest: Quest): Quest {
  const maxId = Math.max(...quest.locations.map((l) => l.id as number));
  const template = quest.locations.find((l) => !l.isStarting) || quest.locations[0];
  return {
    ...quest,
    locations: [
      ...quest.locations,
      {
        ...template,
        id: (maxId + 1) as LocationId,
        isStarting: false,
        isSuccess: false,
        isFaily: false,
        isFailyDeadly: false,
      },
    ],
  };
}

function remumberLocation(quest: Quest, fromId: number, toId: number): Quest {
  const from = fromId as LocationId;
  const to = toId as LocationId;
  return {
    ...quest,
    locations: quest.locations.map((l) => (l.id === from ? { ...l, id: to } : l)),
    jumps: quest.jumps.map((j) => ({
      ...j,
      fromLocationId: j.fromLocationId === from ? to : j.fromLocationId,
      toLocationId: j.toLocationId === from ? to : j.toLocationId,
    })),
  };
}

function collectWarnings<T>(fn: () => T): { result: T; warnings: string[] } {
  const warnings: string[] = [];
  const originalWarn = console.warn;
  console.warn = (message?: unknown) => {
    if (typeof message === "string") {
      warnings.push(message);
    }
  };
  try {
    return { result: fn(), warnings };
  } finally {
    console.warn = originalWarn;
  }
}

describe(`Restoring a saved game by replaying jumps`, function () {
  const data = fs.readFileSync(__dirname + `/../../src/test/saveAndValidation.qm`);
  const quest = parse(data);

  it(`replays to a state equal to the saved one on an unchanged quest`, () => {
    const saved = playToWin(quest);
    const replayed = initGameFromLog(quest, saved.aleaSeed, saved.performedJumps);
    assert.deepStrictEqual(replayed, saved);
    const gameLog = getGameLog(replayed);
    assert.deepStrictEqual(gameLog, getGameLog(saved));
    assert.ok(validateWinningLog(quest, gameLog));
  });

  it(`restores a save on a quest with an extra location`, () => {
    const saved = playToWin(quest);
    const modified = addUnusedLocation(quest);
    const replayed = initGameFromLog(modified, saved.aleaSeed, saved.performedJumps);
    assert.deepStrictEqual(replayed, saved);
    const uiState = getUIState(modified, replayed, DEFAULT_RUS_PLAYER);
    assert.strictEqual(uiState.gameState, "win");
    assert.ok(validateWinningLog(modified, getGameLog(replayed)));
  });

  it(`restores a save when a visited location id changed, unlike the stored state`, () => {
    let saved = initGame(quest, MY_SEED1);
    saved = performJump(JUMP_I_AGREE, quest, saved, date1);
    saved = performJump(2, quest, saved, date1);
    saved = performJump(3, quest, saved, date1);
    saved = performJump(6, quest, saved, date1);
    const newId = Math.max(...quest.locations.map((l) => l.id as number)) + 100;
    const modified = remumberLocation(quest, saved.locationId, newId);

    assert.throws(() => getUIState(modified, saved, DEFAULT_RUS_PLAYER));

    const replayed = initGameFromLog(modified, saved.aleaSeed, saved.performedJumps);
    assert.strictEqual(replayed.locationId, newId);
    const uiState = getUIState(modified, replayed, DEFAULT_RUS_PLAYER);
    assert.strictEqual(uiState.gameState, "running");
    assert.ok(uiState.choices.some((c) => c.jumpId === JUMP_GO_BACK_TO_SHIP));
  });

  it(`stops at the last valid state if a later jump is not present in choices`, () => {
    const saved = playToWin(quest);
    const missingJumpId = saved.performedJumps[3].jumpId;
    const modified: Quest = {
      ...quest,
      jumps: quest.jumps.map((j) =>
        j.id === missingJumpId ? { ...j, id: ((j.id as number) + 10000) as typeof j.id } : j,
      ),
    };
    const { result: replayed, warnings } = collectWarnings(() =>
      initGameFromLog(modified, saved.aleaSeed, saved.performedJumps),
    );
    assert.ok(replayed.performedJumps.length < saved.performedJumps.length);
    assert.strictEqual(replayed.performedJumps.length, 3);
    assert.doesNotThrow(() => getUIState(modified, replayed, DEFAULT_RUS_PLAYER));
    assert.ok(
      warnings.some((w) => w.includes(`jumpId=${missingJumpId} is not present in choices`)),
    );
  });

  it(`stops at the last valid state if a later jump is present but not active`, () => {
    const saved = playToWin(quest);
    const inactiveJumpId = saved.performedJumps[3].jumpId;
    const modified: Quest = {
      ...quest,
      jumps: quest.jumps.map((j) =>
        j.id === inactiveJumpId ? { ...j, formulaToPass: "0", alwaysShow: true } : j,
      ),
    };
    const { result: replayed, warnings } = collectWarnings(() =>
      initGameFromLog(modified, saved.aleaSeed, saved.performedJumps),
    );
    assert.ok(replayed.performedJumps.length < saved.performedJumps.length);
    assert.strictEqual(replayed.performedJumps.length, 3);
    assert.doesNotThrow(() => getUIState(modified, replayed, DEFAULT_RUS_PLAYER));
    const uiState = getUIState(modified, replayed, DEFAULT_RUS_PLAYER);
    const choice = uiState.choices.find((c) => c.jumpId === inactiveJumpId);
    assert.ok(choice && choice.active === false);
    assert.ok(warnings.some((w) => w.includes(`jumpId=${inactiveJumpId} is not active`)));
  });
});
