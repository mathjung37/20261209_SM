import { ProgramWorkspace } from "@/components/program-workspace";

export default function Home() {
  return (
    <main className="page-shell">
      <header className="masthead">
        <div className="school-mark" aria-hidden="true">
          <span>행</span>
        </div>
        <div>
          <p className="product-context">학교 행사자료 관리</p>
          <h1>공문과 명단을 한 번에 정리합니다</h1>
          <p className="intro">
            행사 관련 파일을 함께 올리면 내용을 분석해 날짜·활동별 학생 명단을
            Google Sheets에 바로 기록합니다.
          </p>
        </div>
      </header>

      <ProgramWorkspace />

      <footer className="page-footer">
        <p>공개 업로드 · 로그인 없이 사용</p>
        <p>지원 형식: PDF, PNG, JPG, WEBP, HWPX, DOCX, XLSX</p>
      </footer>
    </main>
  );
}
