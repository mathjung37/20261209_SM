import test from "node:test";
import assert from "node:assert/strict";
import { validateSelectedFiles } from "../lib/upload-validation";

test("DOCX 파일을 지원한다", () => {
  assert.equal(validateSelectedFiles([{ name: "행사계획.docx", size: 133 * 1024 }]), "");
});

test("지원하지 않는 파일명과 지원 형식을 안내한다", () => {
  const message = validateSelectedFiles([{ name: "명단.hwp", size: 1000 }]);
  assert.match(message, /명단\.hwp/);
  assert.match(message, /지원 형식/);
});

test("파일 크기 제한을 구체적으로 안내한다", () => {
  const message = validateSelectedFiles([{ name: "큰문서.pdf", size: 13 * 1024 * 1024 }]);
  assert.match(message, /큰문서\.pdf/);
  assert.match(message, /12MB/);
});
