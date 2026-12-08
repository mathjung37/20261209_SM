import { spawn } from "node:child_process";
import { GoogleAuth } from "google-auth-library";
import { buildBaseTabName, buildRosterPlacements, uniqueTabName } from "./layout";
import type { EventData } from "./schema";

const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets";
let cachedLocalToken: { value: string; expiresAt: number } | null = null;

type SheetProperties = { sheetId: number; title: string };

async function getAccessToken() {
  const mode = process.env.GOOGLE_AUTH_MODE || "adc";
  if (mode === "gcloud-impersonation") {
    if (cachedLocalToken && cachedLocalToken.expiresAt > Date.now()) return cachedLocalToken.value;
    const account = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
    if (!account) throw new Error("GOOGLE_SERVICE_ACCOUNT_EMAIL이 설정되지 않았습니다.");
    const command = process.env.GCLOUD_PATH || "gcloud";
    const args = [
      "auth", "print-access-token",
      `--impersonate-service-account=${account}`,
      `--scopes=${SHEETS_SCOPE}`,
    ];
    const invocation = process.platform === "win32" && command.toLowerCase().endsWith(".cmd")
      ? {
          file: "powershell.exe",
          args: [
            "-NoLogo",
            "-NoProfile",
            "-ExecutionPolicy", "Bypass",
            "-File", command.replace(/\.cmd$/i, ".ps1"),
            ...args,
          ],
        }
      : { file: command, args };
    const token = await readTokenFromProcess(invocation.file, invocation.args);
    cachedLocalToken = { value: token, expiresAt: Date.now() + 45 * 60 * 1000 };
    return token;
  }

  const auth = new GoogleAuth({ scopes: [SHEETS_SCOPE] });
  const client = await auth.getClient();
  const token = await client.getAccessToken();
  if (!token.token) throw new Error("Google 인증 토큰을 발급하지 못했습니다.");
  return token.token;
}

function readTokenFromProcess(file: string, args: string[]) {
  return new Promise<string>((resolve, reject) => {
    const child = spawn(file, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const timer = setTimeout(() => finish(new Error("Google 인증 토큰 발급 시간이 초과되었습니다.")), 30_000);

    function finish(error?: Error, token?: string) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!child.killed) child.kill();
      if (error) reject(error);
      else resolve(token as string);
    }

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
      const token = stdout.split(/\r?\n/).map((line) => line.trim()).find((line) => line.length > 100 && !line.includes(" "));
      if (token) finish(undefined, token);
    });
    child.stderr.on("data", (chunk: Buffer) => { stderr += chunk.toString("utf8"); });
    child.on("error", (error) => finish(error));
    child.on("close", (code) => {
      if (!settled) finish(new Error(`Google 인증 토큰을 발급하지 못했습니다 (${code ?? "unknown"}). ${stderr.trim()}`));
    });
  });
}

async function sheetsFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getAccessToken();
  const response = await fetch(`https://sheets.googleapis.com/v4${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Sheets 기록 실패 (${response.status}): ${detail.slice(0, 500)}`);
  }
  return response.json() as Promise<T>;
}

async function spreadsheetMetadata() {
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  if (!spreadsheetId) throw new Error("GOOGLE_SPREADSHEET_ID가 설정되지 않았습니다.");
  return sheetsFetch<{ sheets: Array<{ properties: SheetProperties & { index: number } }> }>(
    `/spreadsheets/${spreadsheetId}?fields=sheets.properties`,
  );
}

export async function listProgramSheets() {
  const metadata = await spreadsheetMetadata();
  return metadata.sheets
    .map((sheet) => sheet.properties)
    .filter((sheet) => sheet.title !== "시트1")
    .sort((a, b) => b.index - a.index)
    .map((sheet) => ({ sheetId: sheet.sheetId, tabName: sheet.title }));
}

export async function getProgramSheet(sheetId: number) {
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  if (!spreadsheetId) throw new Error("GOOGLE_SPREADSHEET_ID가 설정되지 않았습니다.");
  const metadata = await spreadsheetMetadata();
  const match = metadata.sheets.find((sheet) => sheet.properties.sheetId === sheetId)?.properties;
  if (!match) throw new Error("프로그램 탭을 찾을 수 없습니다.");
  const range = encodeURIComponent(`${quotedSheet(match.title)}!A1:K500`);
  const values = await sheetsFetch<{ values?: string[][] }>(
    `/spreadsheets/${spreadsheetId}/values/${range}?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE`,
  );
  const rows = values.values || [];
  const value = (row: number, column: number) => String(rows[row - 1]?.[column] || "");
  const groups: Array<{ heading: string; students: Array<{ classNumber: string; name: string }> }> = [];
  for (let row = 9; row <= rows.length; row += 1) {
    for (const column of [0, 3, 6, 9]) {
      const heading = value(row, column).trim();
      if (!heading || value(row + 1, column).trim() !== "학반번호" || value(row + 1, column + 1).trim() !== "이름") continue;
      const students: Array<{ classNumber: string; name: string }> = [];
      for (let studentRow = row + 2; studentRow <= rows.length; studentRow += 1) {
        const classNumber = value(studentRow, column).trim();
        const name = value(studentRow, column + 1).trim();
        if (!classNumber && !name) break;
        students.push({ classNumber, name });
      }
      groups.push({ heading, students });
    }
  }
  return {
    sheetId,
    tabName: match.title,
    eventName: value(1, 1),
    eventStart: value(2, 1),
    eventEnd: value(2, 6),
    location: value(3, 1),
    department: value(3, 5),
    contacts: value(3, 9),
    purpose: value(4, 2),
    documentNumber: value(5, 2),
    notes: value(6, 1),
    groups,
  };
}

function quotedSheet(title: string) {
  return `'${title.replace(/'/g, "''")}'`;
}

function cell(column: number, row: number) {
  let value = "";
  let current = column + 1;
  while (current > 0) {
    const remainder = (current - 1) % 26;
    value = String.fromCharCode(65 + remainder) + value;
    current = Math.floor((current - 1) / 26);
  }
  return `${value}${row}`;
}

function gridRange(sheetId: number, startRow: number, endRow: number, startColumn: number, endColumn: number) {
  return {
    sheetId,
    startRowIndex: startRow - 1,
    endRowIndex: endRow,
    startColumnIndex: startColumn,
    endColumnIndex: endColumn,
  };
}

const border = {
  style: "SOLID",
  color: { red: 0.72, green: 0.78, blue: 0.82 },
};

function repeatFormat(range: object, format: object) {
  return { repeatCell: { range, cell: { userEnteredFormat: format }, fields: "userEnteredFormat" } };
}

export async function createEventSheet(event: EventData) {
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  if (!spreadsheetId) throw new Error("GOOGLE_SPREADSHEET_ID가 설정되지 않았습니다.");

  const metadata = await spreadsheetMetadata();
  const baseTitle = buildBaseTabName(event.tabDate, event.shortProgramName, event.eventName);
  const title = uniqueTabName(baseTitle, metadata.sheets.map((sheet) => sheet.properties.title));

  const added = await sheetsFetch<{
    replies: Array<{ addSheet: { properties: SheetProperties } }>;
  }>(`/spreadsheets/${spreadsheetId}:batchUpdate`, {
    method: "POST",
    body: JSON.stringify({
      requests: [{
        addSheet: {
          properties: {
            title,
            gridProperties: { rowCount: 500, columnCount: 11, hideGridlines: true },
          },
        },
      }],
    }),
  });
  const sheetId = added.replies[0].addSheet.properties.sheetId;

  try {
    const placements = buildRosterPlacements(event.groups);
    const lastRow = Math.max(8, ...placements.map((item) => item.startRow + item.height - 1));
    const requests: Array<Record<string, unknown>> = [];
    const merges = [
      [1, 1, 11],
      [2, 1, 4], [2, 4, 6], [2, 6, 11],
      [3, 1, 3], [3, 3, 5], [3, 5, 7], [3, 7, 9], [3, 9, 11],
      [4, 0, 2], [4, 2, 11],
      [5, 0, 2], [5, 2, 11],
      [6, 1, 11],
    ];
    for (const [row, startColumn, endColumn] of merges) {
      requests.push({
        mergeCells: {
          range: gridRange(sheetId, row, row, startColumn, endColumn),
          mergeType: "MERGE_ALL",
        },
      });
    }

    for (const placement of placements) {
      requests.push({
        mergeCells: {
          range: gridRange(sheetId, placement.startRow, placement.startRow, placement.startColumn, placement.startColumn + 2),
          mergeType: "MERGE_ALL",
        },
      });
    }

    requests.push({
      updateSheetProperties: {
        properties: { sheetId, gridProperties: { hideGridlines: true } },
        fields: "gridProperties.hideGridlines",
      },
    });

    const defaultFormat = {
      textFormat: { fontFamily: "Noto Sans KR", fontSize: 10, foregroundColor: { red: 0.09, green: 0.14, blue: 0.19 } },
      verticalAlignment: "MIDDLE",
      wrapStrategy: "WRAP",
    };
    requests.push(repeatFormat(gridRange(sheetId, 1, lastRow, 0, 11), defaultFormat));

    const labelRanges = [
      [1, 1, 0, 1], [2, 2, 0, 1], [2, 2, 4, 6],
      [3, 3, 0, 1], [3, 3, 3, 5], [3, 3, 7, 9],
      [4, 4, 0, 2], [5, 5, 0, 2], [6, 6, 0, 1],
    ];
    for (const [sr, er, sc, ec] of labelRanges) {
      requests.push(repeatFormat(gridRange(sheetId, sr, er, sc, ec), {
        ...defaultFormat,
        backgroundColor: { red: 0.10, green: 0.23, blue: 0.35 },
        textFormat: { ...defaultFormat.textFormat, bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } },
        horizontalAlignment: "CENTER",
        borders: { top: border, bottom: border, left: border, right: border },
      }));
    }

    const valueRanges = [
      [1, 1, 1, 11], [2, 2, 1, 4], [2, 2, 6, 11],
      [3, 3, 1, 3], [3, 3, 5, 7], [3, 3, 9, 11],
      [4, 4, 2, 11], [5, 5, 2, 11], [6, 6, 1, 11],
    ];
    for (const [sr, er, sc, ec] of valueRanges) {
      requests.push(repeatFormat(gridRange(sheetId, sr, er, sc, ec), {
        ...defaultFormat,
        backgroundColor: { red: 0.98, green: 0.99, blue: 1 },
        borders: { top: border, bottom: border, left: border, right: border },
      }));
    }

    for (const placement of placements) {
      requests.push(repeatFormat(gridRange(sheetId, placement.startRow, placement.startRow, placement.startColumn, placement.startColumn + 2), {
        ...defaultFormat,
        backgroundColor: { red: 0.16, green: 0.42, blue: 0.57 },
        textFormat: { ...defaultFormat.textFormat, bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } },
        horizontalAlignment: "CENTER",
        borders: { top: border, bottom: border, left: border, right: border },
      }));
      requests.push(repeatFormat(gridRange(sheetId, placement.startRow + 1, placement.startRow + 1, placement.startColumn, placement.startColumn + 2), {
        ...defaultFormat,
        backgroundColor: { red: 0.90, green: 0.94, blue: 0.97 },
        textFormat: { ...defaultFormat.textFormat, bold: true },
        horizontalAlignment: "CENTER",
        borders: { top: border, bottom: border, left: border, right: border },
      }));
      if (placement.group.students.length) {
        requests.push(repeatFormat(gridRange(sheetId, placement.startRow + 2, placement.startRow + 1 + placement.group.students.length, placement.startColumn, placement.startColumn + 2), {
          ...defaultFormat,
          horizontalAlignment: "CENTER",
          borders: { top: border, bottom: border, left: border, right: border },
        }));
      }
    }

    const widths = [145, 115, 24, 145, 115, 24, 145, 115, 24, 145, 115];
    widths.forEach((pixelSize, index) => requests.push({
      updateDimensionProperties: {
        range: { sheetId, dimension: "COLUMNS", startIndex: index, endIndex: index + 1 },
        properties: { pixelSize },
        fields: "pixelSize",
      },
    }));
    requests.push({
      updateDimensionProperties: {
        range: { sheetId, dimension: "ROWS", startIndex: 0, endIndex: 6 },
        properties: { pixelSize: 38 },
        fields: "pixelSize",
      },
    });

    await sheetsFetch(`/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: "POST",
      body: JSON.stringify({ requests }),
    });

    const sheet = quotedSheet(title);
    const data: Array<{ range: string; values: string[][] }> = [
      { range: `${sheet}!A1`, values: [["행사명"]] },
      { range: `${sheet}!B1`, values: [[event.eventName]] },
      { range: `${sheet}!A2`, values: [["행사 시작 일시"]] },
      { range: `${sheet}!B2`, values: [[event.eventStart]] },
      { range: `${sheet}!E2`, values: [["행사 종료 일시"]] },
      { range: `${sheet}!G2`, values: [[event.eventEnd]] },
      { range: `${sheet}!A3`, values: [["장소"]] },
      { range: `${sheet}!B3`, values: [[event.location]] },
      { range: `${sheet}!D3`, values: [["담당 부서"]] },
      { range: `${sheet}!F3`, values: [[event.department]] },
      { range: `${sheet}!H3`, values: [["담당자"]] },
      { range: `${sheet}!J3`, values: [[event.contacts.join(", ")]] },
      { range: `${sheet}!A4`, values: [["행사 목적/주요 내용"]] },
      { range: `${sheet}!C4`, values: [[event.purpose]] },
      { range: `${sheet}!A5`, values: [["관련 공문 번호"]] },
      { range: `${sheet}!C5`, values: [[event.documentNumber]] },
      { range: `${sheet}!A6`, values: [["비고"]] },
      { range: `${sheet}!B6`, values: [[event.notes]] },
    ];

    for (const placement of placements) {
      const heading = [placement.group.date, placement.group.activity].filter(Boolean).join(" / ") || "참여학생 명단";
      data.push({ range: `${sheet}!${cell(placement.startColumn, placement.startRow)}`, values: [[heading]] });
      data.push({
        range: `${sheet}!${cell(placement.startColumn, placement.startRow + 1)}:${cell(placement.startColumn + 1, placement.startRow + 1)}`,
        values: [["학반번호", "이름"]],
      });
      if (placement.group.students.length) {
        data.push({
          range: `${sheet}!${cell(placement.startColumn, placement.startRow + 2)}:${cell(placement.startColumn + 1, placement.startRow + 1 + placement.group.students.length)}`,
          values: placement.group.students.map((student) => [student.classNumber, student.name]),
        });
      }
    }

    await sheetsFetch(`/spreadsheets/${spreadsheetId}/values:batchUpdate`, {
      method: "POST",
      body: JSON.stringify({ valueInputOption: "USER_ENTERED", data }),
    });

    return {
      tabName: title,
      spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit#gid=${sheetId}`,
      sheetId,
      groupCount: event.groups.length,
      studentCount: event.groups.reduce((sum, group) => sum + group.students.length, 0),
    };
  } catch (error) {
    await sheetsFetch(`/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: "POST",
      body: JSON.stringify({ requests: [{ deleteSheet: { sheetId } }] }),
    }).catch(() => undefined);
    throw error;
  }
}
