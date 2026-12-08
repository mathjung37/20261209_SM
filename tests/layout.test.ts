import assert from "node:assert/strict";
import test from "node:test";
import { buildBaseTabName, buildRosterPlacements, uniqueTabName } from "../lib/layout";

test("명단 구역은 네 개씩 A:B, D:E, G:H, J:K에 배치한다", () => {
  const groups = Array.from({ length: 5 }, (_, index) => ({
    date: `2026-07-${13 + index}`,
    activity: `활동 ${index + 1}`,
    students: Array.from({ length: index + 1 }, () => ({ classNumber: "1101", name: "학생" })),
  }));
  const placements = buildRosterPlacements(groups);
  assert.deepEqual(placements.slice(0, 4).map((item) => item.startColumn), [0, 3, 6, 9]);
  assert.equal(placements[4].startColumn, 0);
  // 첫 묶음은 9~14행, 15~16행을 비우고 17행에서 다시 시작한다.
  assert.equal(placements[4].startRow, 17);
});

test("탭 이름은 시작일과 짧은 프로그램명을 사용한다", () => {
  assert.equal(buildBaseTabName("20261125", "진로 직업 박람회", "행사"), "20261125_진로직업박람회");
});

test("같은 탭 이름이 있으면 순번을 붙인다", () => {
  assert.equal(uniqueTabName("20261125_행사", ["20261125_행사", "20261125_행사 (2)"]), "20261125_행사 (3)");
});
