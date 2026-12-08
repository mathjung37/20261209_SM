import assert from "node:assert/strict";
import test from "node:test";
import { summarizeLocation, toBulletStyle } from "../lib/event-format";

test("여러 장소는 첫 장소 뒤에 외를 붙인다", () => {
  assert.equal(summarizeLocation("광신방송예술고 스튜디오 및 체육관"), "광신방송예술고 스튜디오 외");
  assert.equal(summarizeLocation("광신방송예술고 스튜디오"), "광신방송예술고 스튜디오");
});

test("목적과 비고는 개조식으로 정리한다", () => {
  assert.equal(toBulletStyle("- 진로 탐색\n• 직업 체험"), "• 진로 탐색\n• 직업 체험");
  assert.equal(toBulletStyle(""), "");
});
