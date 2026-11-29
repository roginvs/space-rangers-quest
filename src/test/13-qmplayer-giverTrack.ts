import { parse } from "../lib/qmreader";

import * as fs from "fs";
import * as assert from "assert";
import "mocha";

import { initGame, getUIState, performJump, Quest } from "../lib/qmplayer/funcs";
import { JUMP_I_AGREE } from "../lib/qmplayer/defs";
import { DEFAULT_RUS_PLAYER } from "../lib/qmplayer/player";
import { getGiverTrack } from "../lib/qmplayer/giverTrack";

describe("Giver race music", function () {
  const quest: Quest = parse(fs.readFileSync(__dirname + "/../../src/test/mediatest.qmm"));

  it("Plays giver track on starting and returnedending, random after agree", () => {
    for (const seed of ["a", "b", "seed1", "seed2", "xyz123"]) {
      const starting = initGame(quest, seed);
      const startTrack = getUIState(quest, starting, DEFAULT_RUS_PLAYER).trackName;
      assert.ok(startTrack);

      const afterAgree = performJump(JUMP_I_AGREE, quest, starting);
      assert.strictEqual(getUIState(quest, afterAgree, DEFAULT_RUS_PLAYER).trackName, null);

      const ending = { ...afterAgree, state: "returnedending" as const };
      const endUi = getUIState(quest, ending, DEFAULT_RUS_PLAYER);
      assert.strictEqual(endUi.gameState, "win");
      assert.strictEqual(endUi.trackName, startTrack);
    }
  });

  it("Single race quest gives its track", () => {
    for (const seed of ["a", "b", "seed1"]) {
      assert.strictEqual(getGiverTrack(16, seed), "QuestSoundtrack.ForQuest_Gaal");
      assert.strictEqual(getGiverTrack(1, seed), "QuestSoundtrack.ForQuest_MalocHymn");
    }
    const gaalQuest = { ...quest, givingRace: 16 };
    const ui = getUIState(gaalQuest, initGame(gaalQuest, "a"), DEFAULT_RUS_PLAYER);
    assert.strictEqual(ui.trackName, "QuestSoundtrack.ForQuest_Gaal");
  });

  it("Picks only allowed races, mask 0 means all", () => {
    const seeds = Array.from({ length: 50 }, (_, i) => `seed${i}`);
    const peopleOrFei = new Set(seeds.map((seed) => getGiverTrack(4 + 8, seed)));
    assert.deepStrictEqual(Array.from(peopleOrFei).sort(), [
      "QuestSoundtrack.ForQuest_Fei",
      "QuestSoundtrack.ForQuest_People",
    ]);
    assert.strictEqual(new Set(seeds.map((seed) => getGiverTrack(0, seed))).size, 5);
  });
});
