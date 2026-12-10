export const GUILD_MODERATORS = [
  "Elena",   // #1 Top Guild
  "Sofia",   // #2
  "Aria",    // #3
  "Maya",    // #4
  "Liam",    // #5
  "Chloe",   // #6
  "Zara",    // #7
  "Noah",    // #8
  "Nora",    // #9
  "Ethan",   // #10
  "Aanya",   // #11
  "Hana",    // #12
  "Lucas",   // #13
  "Isla",    // #14
  "Ananya",  // #15
];

export function getModeratorForRank(rank?: number): string {
  const r = rank && rank > 0 ? rank : 1;
  return GUILD_MODERATORS[(r - 1) % GUILD_MODERATORS.length];
}
