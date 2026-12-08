"use client";

import { useCallback, useEffect, useState } from "react";
import { UploadPanel, type ProcessResult } from "./upload-panel";

type ProgramSummary = {
  sheetId: number;
  tabName: string;
};

type ProgramDetail = {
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

const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

export function ProgramWorkspace() {
  const [programs, setPrograms] = useState<ProgramSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<ProgramDetail | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [listError, setListError] = useState("");

  const loadPrograms = useCallback(async () => {
    setLoadingList(true);
    try {
      const response = await fetch(`${apiBase}/api/programs`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "프로그램 목록을 불러오지 못했습니다.");
      setPrograms(body.programs);
      setListError("");
    } catch (error) {
      setListError(error instanceof Error ? error.message : "프로그램 목록을 불러오지 못했습니다.");
    } finally {
      setLoadingList(false);
    }
  }, []);

  const selectProgram = useCallback(async (sheetId: number) => {
    setSelectedId(sheetId);
    setLoadingDetail(true);
    try {
      const response = await fetch(`${apiBase}/api/programs/${sheetId}`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "프로그램 정보를 불러오지 못했습니다.");
      setDetail(body);
    } catch {
      setDetail(null);
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    void loadPrograms();
  }, [loadPrograms]);

  async function onCreated(result: ProcessResult) {
    await loadPrograms();
    await selectProgram(result.sheetId);
  }

  return (
    <>
      <UploadPanel onCreated={onCreated} />

      <section className="archive" aria-labelledby="archive-title">
        <aside className="program-list-panel">
          <div className="archive-heading">
            <div>
              <h2 id="archive-title">등록된 프로그램</h2>
              <p>Google Sheets에 누적된 행사 탭입니다.</p>
            </div>
            <button type="button" onClick={() => void loadPrograms()} disabled={loadingList}>
              새로고침
            </button>
          </div>

          {listError && <p className="inline-error">{listError}</p>}
          {loadingList ? (
            <p className="empty-list">목록을 불러오는 중입니다.</p>
          ) : programs.length === 0 ? (
            <p className="empty-list">아직 등록된 프로그램이 없습니다.</p>
          ) : (
            <ul className="program-list">
              {programs.map((program) => (
                <li key={program.sheetId}>
                  <button
                    type="button"
                    className={selectedId === program.sheetId ? "is-selected" : ""}
                    onClick={() => void selectProgram(program.sheetId)}
                  >
                    <span>{program.tabName}</span>
                    <small>관련정보 보기</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <div className="program-detail-panel">
          {loadingDetail ? (
            <div className="detail-placeholder">프로그램 정보를 불러오는 중입니다.</div>
          ) : detail ? (
            <ProgramDetailView detail={detail} />
          ) : (
            <div className="detail-placeholder">
              <strong>프로그램을 선택하세요.</strong>
              <span>왼쪽 목록을 누르면 기본 정보와 참여학생 명단이 표시됩니다.</span>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

function ProgramDetailView({ detail }: { detail: ProgramDetail }) {
  const rows = [
    ["행사 시작 일시", detail.eventStart],
    ["행사 종료 일시", detail.eventEnd],
    ["장소", detail.location],
    ["담당 부서", detail.department],
    ["담당자", detail.contacts],
    ["관련 공문 번호", detail.documentNumber],
    ["비고", detail.notes],
  ];

  return (
    <article className="program-detail">
      <header>
        <p>{detail.tabName}</p>
        <h2>{detail.eventName || detail.tabName}</h2>
      </header>

      <dl className="detail-grid">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || "-"}</dd>
          </div>
        ))}
        <div className="detail-wide">
          <dt>행사 목적/주요 내용</dt>
          <dd>{detail.purpose || "-"}</dd>
        </div>
      </dl>

      <div className="roster-heading">
        <h3>날짜·활동별 참여학생</h3>
        <span>명단 구역 {detail.groups.length}개</span>
      </div>
      <div className="roster-grid">
        {detail.groups.map((group, index) => (
          <section className="roster-card" key={`${group.heading}:${index}`}>
            <h4>{group.heading}</h4>
            <div className="roster-table">
              <div className="roster-row roster-header"><span>학반번호</span><span>이름</span></div>
              {group.students.map((student, studentIndex) => (
                <div className="roster-row" key={`${student.classNumber}:${student.name}:${studentIndex}`}>
                  <span>{student.classNumber}</span><span>{student.name}</span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </article>
  );
}
