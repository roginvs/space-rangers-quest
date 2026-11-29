import { Alea } from "../alea";

/** Music of the quest giver race, index is the race bit in givingRace */
const RACE_TRACKS = [
  "QuestSoundtrack.ForQuest_MalocHymn",
  "QuestSoundtrack.ForQuest_Peleng",
  "QuestSoundtrack.ForQuest_People",
  "QuestSoundtrack.ForQuest_Fei",
  "QuestSoundtrack.ForQuest_Gaal",
];

/**
 * Track for the task and congratulation screens.
 * Same seed gives same race, so start and end of one game match.
 */
export function getGiverTrack(givingRace: number, seed: string): string {
  const allowed = RACE_TRACKS.filter((_, i) => givingRace & (1 << i));
  const tracks = allowed.length > 0 ? allowed : RACE_TRACKS;

  // Own suffix so the choice does not repeat the first random number of the game
  return tracks[new Alea(seed + "giver").random(tracks.length)];
}
