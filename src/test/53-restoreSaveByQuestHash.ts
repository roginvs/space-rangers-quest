import { parse, LocationId } from "../lib/qmreader";

import * as fs from "fs";
import * as assert from "assert";
import "mocha";

import {
  GameState,
  initGame,
  performJump,
  JUMP_I_AGREE,
  JUMP_GO_BACK_TO_SHIP,
} from "../lib/qmplayer";
import { Quest } from "../lib/qmplayer/funcs";
import {
  attachQuestHash,
  getQuestHash,
  initGameFromLog,
  restoreSavedGame,
} from "../lib/qmplayer/replay";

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

describe(`Restoring a saved game with a quest hash`, function () {
  const data = fs.readFileSync(__dirname + `/../../src/test/saveAndValidation.qm`);
  const quest = parse(data);

  it(`hashes the same quest the same way and a changed quest differently`, () => {
    const hash = getQuestHash(quest);
    assert.strictEqual(hash, getQuestHash(quest));
    assert.strictEqual(hash.length, 64);
    assert.notStrictEqual(hash, getQuestHash(addUnusedLocation(quest)));
  });

  it(`uses the stored state as-is when the quest hash matches`, () => {
    const saved = playToWin(quest);
    const withHash = attachQuestHash(quest, saved);
    assert.strictEqual(withHash.questHash, getQuestHash(quest));
    const tweaked = { ...withHash, imageName: "tweaked-by-test.jpg" };
    const restored = restoreSavedGame(quest, tweaked);
    assert.strictEqual(restored.imageName, "tweaked-by-test.jpg");
    assert.ok(!("questHash" in restored));
  });

  it(`replays jumps when the quest hash is different`, () => {
    const saved = playToWin(quest);
    const tweaked = { ...attachQuestHash(quest, saved), imageName: "tweaked-by-test.jpg" };
    const modified = addUnusedLocation(quest);
    const restored = restoreSavedGame(modified, tweaked);
    const replayed = initGameFromLog(modified, saved.aleaSeed, saved.performedJumps);
    assert.deepStrictEqual(restored, replayed);
    assert.notStrictEqual(restored.imageName, "tweaked-by-test.jpg");
  });

  it(`replays jumps when the quest hash is missing (old saves)`, () => {
    const saved = playToWin(quest);
    const tweaked = { ...saved, imageName: "tweaked-by-test.jpg" };
    const restored = restoreSavedGame(quest, tweaked);
    const replayed = initGameFromLog(quest, saved.aleaSeed, saved.performedJumps);
    assert.deepStrictEqual(restored, replayed);
    assert.notStrictEqual(restored.imageName, "tweaked-by-test.jpg");
  });
});
