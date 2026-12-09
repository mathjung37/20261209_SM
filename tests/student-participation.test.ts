import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const code = readFileSync("apps-script/Code.gs", "utf8");

test("student participation matches class number first and unique name second", () => {
  const context = vm.createContext({});
  vm.runInContext(code, context);
  const buildRows = context.buildStudentParticipationRows_ as (
    roster: string[][],
    events: Array<{ tabName: string; groups: Array<{ heading: string; students: Array<{ classNumber: string; name: string }> }> }>,
  ) => Array<Array<string | number>>;

  const rows = buildRows(
    [["1101", "김하나"], ["1102", "김하나"], ["1103", "박서준"]],
    [{
      tabName: "20261209_행사",
      groups: [
        { heading: "2026-12-09 / 오전", students: [{ classNumber: "1102", name: "김하나" }] },
        { heading: "2026-12-09 / 오후", students: [{ classNumber: "", name: "박서준" }] },
        { heading: "2026-12-09 / 확인불가", students: [{ classNumber: "", name: "김하나" }] },
      ],
    }],
  );

  assert.deepEqual(Array.from(rows[0]), ["1101", "김하나", 0, 0, ""]);
  assert.deepEqual(Array.from(rows[1]), ["1102", "김하나", 1, 1, "2026-12-09 / 오전"]);
  assert.deepEqual(Array.from(rows[2]), ["1103", "박서준", 1, 1, "2026-12-09 / 오후"]);
});

test("multiple activities in one event count as one event and two activities", () => {
  const context = vm.createContext({});
  vm.runInContext(code, context);
  const rows = context.buildStudentParticipationRows_(
    [["1101", "김하나"]],
    [{
      tabName: "20261209_행사",
      groups: [
        { heading: "첫 활동", students: [{ classNumber: "1101", name: "김하나" }] },
        { heading: "둘째 활동", students: [{ classNumber: "1101", name: "김하나" }] },
      ],
    }],
  );
  assert.deepEqual(Array.from(rows[0]), ["1101", "김하나", 1, 2, "첫 활동\n둘째 활동"]);
});
