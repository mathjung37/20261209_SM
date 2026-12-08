"use client";

import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";
import {
  processEventFiles,
  resumeEventProcessing,
  supportsJobResume,
  type ProcessProgress,
  type ProcessResult,
} from "@/lib/client-api";
import { ACCEPTED_FILE_TYPES, validateSelectedFiles } from "@/lib/upload-validation";

export type { ProcessResult } from "@/lib/client-api";

const ACTIVE_REQUEST_KEY = "school-event-active-request-id";

function formatBytes(size: number) {
  if (size < 1024 * 1024) return `${Math.ceil(size / 1024)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

export function UploadPanel({ onCreated }: { onCreated?: (result: ProcessResult) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<"idle" | "working" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<ProcessResult | null>(null);
  const [requestId, setRequestId] = useState("");
  const recoveringRef = useRef(false);

  useEffect(() => {
    if (!supportsJobResume || recoveringRef.current) return;
    const savedRequestId = window.localStorage.getItem(ACTIVE_REQUEST_KEY);
    if (!savedRequestId) return;
    recoveringRef.current = true;
    setRequestId(savedRequestId);
    setStatus("working");
    setMessage("이전에 접수한 작업의 진행 상황을 확인하고 있습니다.");
    resumeEventProcessing(savedRequestId, updateProgress)
      .then((body) => {
        window.localStorage.removeItem(ACTIVE_REQUEST_KEY);
        setResult(body);
        setStatus("success");
        setMessage("행사 탭을 만들고 명단 기록을 마쳤습니다.");
        onCreated?.(body);
      })
      .catch((error) => {
        window.localStorage.removeItem(ACTIVE_REQUEST_KEY);
        setStatus("error");
        setMessage(error instanceof Error ? error.message : "이전 작업의 진행 상황을 확인하지 못했습니다.");
      })
      .finally(() => {
        recoveringRef.current = false;
      });
  }, [onCreated]);

  function updateProgress(progress: ProcessProgress) {
    if (progress.requestId) {
      setRequestId(progress.requestId);
      window.localStorage.setItem(ACTIVE_REQUEST_KEY, progress.requestId);
    }
    setMessage(progress.message);
  }

  function addFiles(incoming: FileList | File[]) {
    const next = Array.from(incoming);
    const keyed = new Map(files.map((file) => [`${file.name}:${file.size}`, file]));
    next.forEach((file) => keyed.set(`${file.name}:${file.size}`, file));
    const combined = Array.from(keyed.values());
    const validationError = validateSelectedFiles(combined);
    if (validationError) {
      setStatus("error");
      setMessage(validationError);
      setResult(null);
      return;
    }
    setFiles(combined);
    setStatus("idle");
    setMessage("");
    setResult(null);
    setRequestId("");
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) addFiles(event.target.files);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    addFiles(event.dataTransfer.files);
  }

  function removeFile(index: number) {
    setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index));
  }

  async function processFiles() {
    if (!files.length) return;

    setStatus("working");
    setMessage("문서에서 행사 정보와 학생 명단을 찾고 있습니다.");
    setResult(null);

    try {
      const body = await processEventFiles(files, updateProgress);
      window.localStorage.removeItem(ACTIVE_REQUEST_KEY);
      setResult(body);
      setStatus("success");
      setMessage("행사 탭을 만들고 명단 기록을 마쳤습니다.");
      onCreated?.(body);
    } catch (error) {
      window.localStorage.removeItem(ACTIVE_REQUEST_KEY);
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "처리 중 오류가 발생했습니다.");
    }
  }

  return (
    <section className="workspace" aria-labelledby="upload-title">
      <div className="section-heading">
        <div>
          <h2 id="upload-title">행사자료 올리기</h2>
          <p>공문과 관련 명단을 구분하지 말고 모두 함께 선택하세요.</p>
        </div>
        <span className="mode-label">자동 분류</span>
      </div>

      <div
        className={`drop-zone ${dragging ? "is-dragging" : ""}`}
        onDragEnter={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") inputRef.current?.click();
        }}
      >
        <input
          ref={inputRef}
          className="visually-hidden"
          type="file"
          accept={ACCEPTED_FILE_TYPES}
          multiple
          onChange={onFileChange}
        />
        <div className="document-icon" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <p className="drop-title">파일을 끌어 놓거나 눌러서 선택</p>
        <p className="drop-help">PDF, 이미지, HWPX, DOCX, XLSX · 최대 10개</p>
      </div>

      {files.length > 0 && (
        <div className="file-section">
          <div className="file-summary">
            <strong>선택한 파일 {files.length}개</strong>
            <button type="button" onClick={() => setFiles([])}>
              모두 지우기
            </button>
          </div>
          <ul className="file-list">
            {files.map((file, index) => (
              <li key={`${file.name}:${file.size}`}>
                <div>
                  <span className="file-name">{file.name}</span>
                  <span className="file-size">{formatBytes(file.size)}</span>
                </div>
                <button type="button" onClick={() => removeFile(index)} aria-label={`${file.name} 삭제`}>
                  삭제
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="action-row">
        <div className="action-note">
          <strong>확인 화면 없이 바로 기록됩니다.</strong>
          <span>분석이 끝나면 새 행사 탭의 링크가 표시됩니다.</span>
        </div>
        <button
          className="primary-action"
          type="button"
          disabled={!files.length || status === "working"}
          onClick={processFiles}
        >
          {status === "working" ? "자료 정리 중" : "Google Sheets에 기록"}
        </button>
      </div>

      {status !== "idle" && (
        <div className={`status-panel status-${status}`} role="status">
          <div className="status-symbol" aria-hidden="true">
            {status === "working" ? <span className="spinner" /> : status === "success" ? "✓" : "!"}
          </div>
          <div>
            <strong>{message}</strong>
            {requestId && <p>접수번호: {requestId}</p>}
            {result && (
              <p>
                {result.tabName} · 명단 구역 {result.groupCount}개 · 학생 {result.studentCount}명
              </p>
            )}
          </div>
          {result && (
            <a href={result.spreadsheetUrl} target="_blank" rel="noreferrer">
              생성된 탭 열기
            </a>
          )}
        </div>
      )}
    </section>
  );
}
