const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";
const isAppsScript = apiBase.includes("script.google.com/macros/s/");

export type ProgramSummary = { sheetId: number; tabName: string };

export type ProgramDetail = {
  sheetId: number;
  tabName: string;
  eventName: string;
  eventStart: string;
  eventEnd: string;
  location: string;
  department: string;
  contacts: string;
  purpose: string;
  documentNumber: string;
  notes: string;
  groups: Array<{
    heading: string;
    students: Array<{ classNumber: string; name: string }>;
  }>;
};

export type ProcessResult = {
  ok: true;
  sheetId: number;
  tabName: string;
  spreadsheetUrl: string;
  studentCount: number;
  groupCount: number;
};

export async function listPrograms(): Promise<ProgramSummary[]> {
  const body = isAppsScript
    ? await jsonp({ action: "list" })
    : await fetchJson(`${apiBase}/api/programs`);
  if (!body.ok) throw new Error(body.error || "프로그램 목록을 불러오지 못했습니다.");
  return body.programs;
}

export async function getProgram(sheetId: number): Promise<ProgramDetail> {
  const body = isAppsScript
    ? await jsonp({ action: "detail", sheetId: String(sheetId) })
    : await fetchJson(`${apiBase}/api/programs/${sheetId}`);
  if (!body.ok) throw new Error(body.error || "프로그램 정보를 불러오지 못했습니다.");
  return body;
}

export async function processEventFiles(files: File[]): Promise<ProcessResult> {
  if (!isAppsScript) {
    const form = new FormData();
    files.forEach((file) => form.append("files", file));
    const body = await fetchJson(`${apiBase}/api/process`, { method: "POST", body: form });
    if (!body.ok) throw new Error(body.error || "처리 중 오류가 발생했습니다.");
    return body;
  }

  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > 20 * 1024 * 1024) {
    throw new Error("Apps Script 버전은 한 행사당 전체 파일 크기를 20MB 이하로 올려 주세요.");
  }

  const requestId = crypto.randomUUID();
  const encodedFiles = await Promise.all(files.map(async (file) => ({
    name: file.name,
    type: file.type,
    size: file.size,
    data: await readBase64(file),
  })));
  const body = new URLSearchParams({ payload: JSON.stringify({ requestId, files: encodedFiles }) });
  void fetch(apiBase, { method: "POST", mode: "no-cors", body }).catch(() => undefined);

  for (let attempt = 0; attempt < 180; attempt += 1) {
    await wait(2000);
    const status = await jsonp({ action: "status", requestId }).catch(() => null);
    if (!status || status.status === "pending" || status.status === "working") continue;
    if (status.status === "error") throw new Error(status.error || "자료 처리 중 오류가 발생했습니다.");
    if (status.status === "success") return status.result;
  }
  throw new Error("처리 시간이 길어지고 있습니다. 잠시 뒤 프로그램 목록에서 결과를 확인해 주세요.");
}

async function fetchJson(url: string, init?: RequestInit) {
  const response = await fetch(url, { ...init, cache: "no-store" });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "서버 요청에 실패했습니다.");
  return body;
}

function jsonp(params: Record<string, string>): Promise<any> {
  return new Promise((resolve, reject) => {
    const callbackName = `__gas_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const script = document.createElement("script");
    const timeout = window.setTimeout(() => finish(new Error("Apps Script 응답 시간이 초과되었습니다.")), 30000);
    const finish = (error?: Error, value?: unknown) => {
      window.clearTimeout(timeout);
      script.remove();
      delete (window as unknown as Record<string, unknown>)[callbackName];
      if (error) reject(error);
      else resolve(value);
    };
    (window as unknown as Record<string, unknown>)[callbackName] = (value: unknown) => finish(undefined, value);
    const query = new URLSearchParams({ ...params, callback: callbackName, _: String(Date.now()) });
    script.src = `${apiBase}?${query.toString()}`;
    script.onerror = () => finish(new Error("Apps Script에 연결하지 못했습니다."));
    document.head.appendChild(script);
  });
}

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",", 2)[1] || "");
    reader.onerror = () => reject(new Error(`${file.name} 파일을 읽지 못했습니다.`));
    reader.readAsDataURL(file);
  });
}

function wait(milliseconds: number) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}
