const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";
const isAppsScript = apiBase.includes("script.google.com/macros/s/");
export const supportsJobResume = isAppsScript;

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

export type ProcessProgress = {
  requestId: string;
  stage: "accepted" | "uploading" | "working";
  message: string;
};

type ProgressHandler = (progress: ProcessProgress) => void;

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

export async function processEventFiles(files: File[], onProgress?: ProgressHandler): Promise<ProcessResult> {
  if (!isAppsScript) {
    onProgress?.({ requestId: "", stage: "uploading", message: "파일을 백엔드로 전송하고 있습니다." });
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

  const accepted = await jsonp({ action: "start" });
  if (!accepted.ok || !accepted.requestId) throw new Error(accepted.error || "업로드 접수번호를 발급하지 못했습니다.");
  const requestId = String(accepted.requestId);
  onProgress?.({
    requestId,
    stage: "accepted",
    message: "접수가 완료되었습니다. 파일 전송을 준비하고 있습니다.",
  });
  const encodedFiles = await Promise.all(files.map(async (file) => ({
    name: file.name,
    type: file.type,
    size: file.size,
    data: await readBase64(file),
  })));
  const body = new URLSearchParams({ payload: JSON.stringify({ requestId, files: encodedFiles }) });
  onProgress?.({ requestId, stage: "uploading", message: "접수된 파일을 서버로 전송하고 있습니다." });
  let uploadError: Error | null = null;
  void fetch(apiBase, { method: "POST", mode: "no-cors", body }).catch((error) => {
    uploadError = error instanceof Error ? error : new Error("파일 전송 연결이 끊어졌습니다.");
  });
  return pollJob(requestId, onProgress, () => uploadError);
}

export async function resumeEventProcessing(requestId: string, onProgress?: ProgressHandler): Promise<ProcessResult> {
  if (!isAppsScript) throw new Error("이 백엔드는 접수 작업 복구를 지원하지 않습니다.");
  onProgress?.({ requestId, stage: "working", message: "이전에 접수한 작업의 진행 상황을 확인하고 있습니다." });
  return pollJob(requestId, onProgress);
}

async function pollJob(requestId: string, onProgress?: ProgressHandler, getUploadError?: () => Error | null) {
  let connectionFailures = 0;
  for (let attempt = 0; attempt < 210; attempt += 1) {
    await wait(2000);
    const status = await jsonp({ action: "status", requestId }).catch(() => null);
    if (!status) {
      connectionFailures += 1;
      if (connectionFailures >= 5) throw new Error("진행 상태를 5회 연속 확인하지 못했습니다. 인터넷 연결을 확인한 뒤 페이지를 다시 열어 주세요.");
      continue;
    }
    connectionFailures = 0;
    if (status.status === "accepted") {
      if (getUploadError?.()) throw new Error(`파일 전송에 실패했습니다: ${getUploadError()?.message}`);
      onProgress?.({ requestId, stage: "uploading", message: status.message || "접수 완료 후 파일 전송을 기다리고 있습니다." });
      continue;
    }
    if (status.status === "working") {
      const elapsed = Number(status.startedAt ? Date.now() - status.startedAt : 0);
      onProgress?.({
        requestId,
        stage: "working",
        message: elapsed >= 120000
          ? "분석이 평소보다 오래 걸리고 있습니다. 창을 닫아도 같은 브라우저에서 다시 진행 상황을 확인할 수 있습니다."
          : status.message || "문서에서 행사 정보와 학생 명단을 찾고 있습니다.",
      });
      continue;
    }
    if (status.status === "error") throw new Error(status.error || "자료 처리 중 오류가 발생했습니다.");
    if (status.status === "success") return status.result;
  }
  throw new Error("처리 시간이 7분을 초과했습니다. 등록된 프로그램 목록과 Google Sheets를 확인한 뒤, 결과가 없다면 파일을 다시 올려 주세요.");
}

async function fetchJson(url: string, init?: RequestInit) {
  const response = await fetch(url, { ...init, cache: "no-store" });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "서버 요청에 실패했습니다.");
  return body;
}

async function jsonp(params: Record<string, string>): Promise<any> {
  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await jsonpOnce(params);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("알 수 없는 연결 오류가 발생했습니다.");
      if (attempt < 3) await wait(attempt * 750);
    }
  }
  const networkHint = typeof navigator !== "undefined" && !navigator.onLine
    ? "인터넷 연결이 끊어진 상태입니다."
    : "브라우저 또는 학교 네트워크에서 script.google.com 연결이 차단됐을 수 있습니다.";
  throw new Error(`Apps Script 연결을 3회 시도했지만 응답을 받지 못했습니다. ${networkHint} (${lastError?.message || "연결 실패"})`);
}

function jsonpOnce(params: Record<string, string>): Promise<any> {
  return new Promise((resolve, reject) => {
    const callbackName = `__gas_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const script = document.createElement("script");
    const timeout = window.setTimeout(() => finish(new Error("10초 동안 응답이 없습니다.")), 10000);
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
    script.onerror = () => finish(new Error("Apps Script 스크립트 요청이 차단되거나 실패했습니다."));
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
