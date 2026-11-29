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

  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return tracks[hash % tracks.length];
}
