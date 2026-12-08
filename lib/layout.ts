import type { RosterGroup } from "./schema";

export type RosterPlacement = {
  group: RosterGroup;
  startRow: number;
  startColumn: number;
  height: number;
};

export function buildRosterPlacements(groups: RosterGroup[], firstRow = 9): RosterPlacement[] {
  const placements: RosterPlacement[] = [];
  let row = firstRow;

  for (let index = 0; index < groups.length; index += 4) {
    const batch = groups.slice(index, index + 4);
    const heights = batch.map((group) => Math.max(2, group.students.length + 2));

    batch.forEach((group, batchIndex) => {
      placements.push({
        group,
        startRow: row,
        startColumn: batchIndex * 3,
        height: heights[batchIndex],
      });
    });

    row += Math.max(...heights) + 2;
  }

  return placements;
}

export function sanitizeProgramName(value: string) {
  const cleaned = value
    .replace(/[\\/:*?\[\]]/g, " ")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || "행사";
}

export function buildBaseTabName(tabDate: string, shortProgramName: string, eventName: string) {
  const date = /^\d{8}$/.test(tabDate) ? tabDate : "날짜미상";
  const program = sanitizeProgramName(shortProgramName || eventName).replace(/\s/g, "");
  return `${date}_${program}`.slice(0, 90);
}

export function uniqueTabName(base: string, existing: string[]) {
  if (!existing.includes(base)) return base;
  let counter = 2;
  while (existing.includes(`${base} (${counter})`)) counter += 1;
  return `${base.slice(0, 94 - String(counter).length)} (${counter})`;
}
