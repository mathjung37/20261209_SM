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

      <section className="manual-overview" aria-labelledby="manual-title">
        <div className="manual-heading">
          <div>
            <p>사용 순서</p>
            <h2 id="manual-title">공문을 올리면 행사별 시트까지 자동으로 만듭니다</h2>
          </div>
          <span>약 1~3분</span>
        </div>
        <ol className="manual-steps">
          <li>
            <span className="step-number">1</span>
            <div>
              <strong>행사자료 준비</strong>
              <p>공문과 별첨 명단을 한 폴더에 준비합니다. 파일 순서는 상관없습니다.</p>
            </div>
          </li>
          <li>
            <span className="step-number">2</span>
            <div>
              <strong>파일을 함께 올리기</strong>
              <p>여러 파일을 선택하거나 끌어 놓은 뒤 Google Sheets에 기록을 누릅니다.</p>
            </div>
          </li>
          <li>
            <span className="step-number">3</span>
            <div>
              <strong>결과 확인</strong>
              <p>접수번호로 진행 상황을 확인하고, 완료되면 행사 탭과 학생별 현황을 엽니다.</p>
            </div>
          </li>
        </ol>
      </section>

      <ProgramWorkspace />

      <footer className="page-footer">
        <p>공개 업로드 · 로그인 없이 사용</p>
        <p>지원 형식: PDF, PNG, JPG, WEBP, HWPX, DOCX, XLSX</p>
      </footer>
    </main>
  );
}
