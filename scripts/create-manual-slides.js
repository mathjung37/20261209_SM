const pptxgen = require('pptxgenjs');

const pptx = new pptxgen();
pptx.layout = 'LAYOUT_WIDE';
pptx.author = '학교 행사자료 정리 웹앱';
pptx.subject = '행사자료 업로드 및 Google Sheets 정리 매뉴얼';
pptx.title = '학교 행사자료 정리 웹앱 사용 매뉴얼';
pptx.company = '학교 행사자료 정리 웹앱';
pptx.lang = 'ko-KR';
pptx.theme = {
  headFontFace: 'Malgun Gothic',
  bodyFontFace: 'Malgun Gothic',
  lang: 'ko-KR',
};
pptx.defineSlideMaster({
  title: 'MANUAL',
  background: { color: 'F4F7FA' },
  objects: [
    { rect: { x: 0, y: 0, w: 13.333, h: 0.08, fill: { color: '1B4B73' }, line: { color: '1B4B73' } } },
    { text: { text: '학교 행사자료 정리 웹앱', options: { x: 0.55, y: 7.12, w: 4.5, h: 0.18, fontFace: 'Malgun Gothic', fontSize: 9, color: '6B7F91', margin: 0 } } },
    { text: { text: '2026', options: { x: 12.1, y: 7.12, w: 0.7, h: 0.18, fontFace: 'Malgun Gothic', fontSize: 9, color: '8DA0B1', align: 'right', margin: 0 } } },
  ],
  slideNumber: { x: 12.85, y: 7.1, color: '8DA0B1', fontFace: 'Malgun Gothic', fontSize: 9 },
});

const C = {
  navy: '173F63',
  blue: '2C739E',
  sky: 'DDEEF8',
  pale: 'F4F7FA',
  white: 'FFFFFF',
  text: '13283B',
  muted: '61778A',
  line: 'CAD7E2',
  green: '2A8C73',
  greenPale: 'E4F4EF',
  red: 'E4473B',
  redPale: 'FFF1EF',
  gold: 'E8A735',
};

function addTitle(slide, eyebrow, title, subtitle) {
  slide.addText(eyebrow, { x: 0.65, y: 0.42, w: 2.5, h: 0.25, fontFace: 'Malgun Gothic', fontSize: 11, bold: true, color: C.blue, charSpacing: 0.6, margin: 0 });
  slide.addText(title, { x: 0.65, y: 0.75, w: 11.8, h: 0.62, fontFace: 'Malgun Gothic', fontSize: 27, bold: true, color: C.text, margin: 0, breakLine: false });
  if (subtitle) slide.addText(subtitle, { x: 0.67, y: 1.43, w: 11.3, h: 0.36, fontFace: 'Malgun Gothic', fontSize: 13, color: C.muted, margin: 0, breakLine: false });
}

function addStepPill(slide, number, label, x, y) {
  slide.addShape(pptx.ShapeType.roundRect, { x, y, w: 1.55, h: 0.38, rectRadius: 0.06, fill: { color: C.navy }, line: { color: C.navy } });
  slide.addText(`${number}  ${label}`, { x: x + 0.12, y: y + 0.08, w: 1.3, h: 0.2, fontFace: 'Malgun Gothic', fontSize: 11, bold: true, color: C.white, margin: 0, align: 'center' });
}

function addCard(slide, x, y, w, h, fill = C.white, line = C.line) {
  slide.addShape(pptx.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.06, fill: { color: fill }, line: { color: line, width: 1 } });
}

function addBullet(slide, x, y, title, body, accent = C.blue) {
  slide.addShape(pptx.ShapeType.ellipse, { x, y: y + 0.03, w: 0.24, h: 0.24, fill: { color: accent }, line: { color: accent } });
  slide.addText(title, { x: x + 0.38, y, w: 3.9, h: 0.28, fontFace: 'Malgun Gothic', fontSize: 15, bold: true, color: C.text, margin: 0 });
  slide.addText(body, { x: x + 0.38, y: y + 0.36, w: 3.85, h: 0.7, fontFace: 'Malgun Gothic', fontSize: 11.5, color: C.muted, margin: 0, breakLine: false, valign: 'top' });
}

// 1. Cover
{
  const s = pptx.addSlide();
  s.background = { color: C.pale };
  s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 4.35, h: 7.5, fill: { color: C.navy }, line: { color: C.navy } });
  s.addShape(pptx.ShapeType.roundRect, { x: 0.65, y: 0.7, w: 0.72, h: 0.72, rectRadius: 0.08, fill: { color: C.white, transparency: 88 }, line: { color: C.white, transparency: 100 } });
  s.addText('행', { x: 0.81, y: 0.83, w: 0.4, h: 0.35, fontFace: 'Malgun Gothic', fontSize: 22, bold: true, color: C.white, margin: 0, align: 'center' });
  s.addText('학교 행사자료 정리 웹앱', { x: 0.67, y: 1.78, w: 3.0, h: 0.32, fontFace: 'Malgun Gothic', fontSize: 13, bold: true, color: 'B7D8EC', margin: 0 });
  s.addText('사용\n매뉴얼', { x: 0.65, y: 2.28, w: 3.1, h: 1.45, fontFace: 'Malgun Gothic', fontSize: 34, bold: true, color: C.white, margin: 0, breakLine: false });
  s.addText('공문과 명단을 한 번에 올리면\nAI가 행사정보와 참여학생을 정리합니다.', { x: 0.68, y: 4.15, w: 3.05, h: 0.85, fontFace: 'Malgun Gothic', fontSize: 14, color: 'D9E8F2', margin: 0, breakLine: false });
  s.addText('발표용 요약본 · 4단계', { x: 0.68, y: 6.55, w: 2.6, h: 0.3, fontFace: 'Malgun Gothic', fontSize: 11, color: 'AFC9DB', margin: 0 });

  s.addText('업로드부터 결과 확인까지', { x: 5.05, y: 0.85, w: 6.8, h: 0.55, fontFace: 'Malgun Gothic', fontSize: 27, bold: true, color: C.text, margin: 0 });
  s.addText('담당자는 생성된 Google Sheets에서 필요한 내용만 확인하고 수정하면 됩니다.', { x: 5.08, y: 1.52, w: 7.3, h: 0.38, fontFace: 'Malgun Gothic', fontSize: 13, color: C.muted, margin: 0 });
  const steps = [
    ['01', '자료 준비', '한 행사와 관련된 공문·명단 파일을 함께 준비'],
    ['02', '파일 업로드', '여러 파일 선택 또는 끌어놓기로 한 번에 접수'],
    ['03', '자동 분석', '행사정보와 날짜·활동별 학생 명단을 자동 추출'],
    ['04', '결과 확인', '행사별 탭과 학생별 누적 현황을 Google Sheets에서 확인'],
  ];
  steps.forEach((st, i) => {
    const y = 2.2 + i * 1.13;
    addCard(s, 5.05, y, 7.35, 0.88, C.white, 'D7E1E9');
    s.addShape(pptx.ShapeType.ellipse, { x: 5.28, y: y + 0.2, w: 0.48, h: 0.48, fill: { color: i === 3 ? C.green : C.sky }, line: { color: i === 3 ? C.green : C.sky } });
    s.addText(st[0], { x: 5.31, y: y + 0.34, w: 0.42, h: 0.18, fontFace: 'Malgun Gothic', fontSize: 10, bold: true, color: i === 3 ? C.white : C.navy, margin: 0, align: 'center' });
    s.addText(st[1], { x: 6.0, y: y + 0.16, w: 1.55, h: 0.25, fontFace: 'Malgun Gothic', fontSize: 15, bold: true, color: C.text, margin: 0 });
    s.addText(st[2], { x: 7.62, y: y + 0.17, w: 4.35, h: 0.5, fontFace: 'Malgun Gothic', fontSize: 11.5, color: C.muted, margin: 0, valign: 'mid' });
  });
}

// 2. Upload
{
  const s = pptx.addSlide('MANUAL');
  addTitle(s, 'STEP 01–02', '행사자료를 준비하고 한 번에 올립니다', '공문에 명단이 포함되어 있어도, 별도 명단 파일이 있어도 함께 첨부하면 됩니다.');
  addStepPill(s, '1', '자료 준비', 0.68, 2.03);
  addBullet(s, 0.72, 2.63, '한 행사씩 묶기', '같은 행사에 해당하는 공문·명단·참고자료를 한 번에 선택합니다.');
  addBullet(s, 0.72, 3.88, '지원 형식 확인', 'PDF, 이미지, HWPX, DOCX, XLSX 파일을 사용할 수 있습니다.');
  addBullet(s, 0.72, 5.13, '민감정보 주의', '학생정보가 포함된 자료이므로 필요한 문서만 올리고 결과를 확인합니다.', C.green);

  addCard(s, 5.25, 2.02, 7.35, 4.45, C.white, 'B8CAD8');
  s.addText('행사자료 올리기', { x: 5.66, y: 2.36, w: 2.6, h: 0.35, fontFace: 'Malgun Gothic', fontSize: 20, bold: true, color: C.text, margin: 0 });
  s.addText('공문과 관련 명단을 구분하지 말고 모두 함께 선택하세요.', { x: 5.67, y: 2.83, w: 5.6, h: 0.28, fontFace: 'Malgun Gothic', fontSize: 11.5, color: C.muted, margin: 0 });
  s.addShape(pptx.ShapeType.roundRect, { x: 5.66, y: 3.35, w: 6.48, h: 1.82, rectRadius: 0.04, fill: { color: 'F8FBFD' }, line: { color: '7EA5BF', width: 1.5, dash: 'dash' } });
  s.addText('＋', { x: 8.35, y: 3.65, w: 0.9, h: 0.5, fontFace: 'Malgun Gothic', fontSize: 30, bold: true, color: C.blue, align: 'center', margin: 0 });
  s.addText('파일을 끌어 놓거나 눌러서 선택', { x: 7.05, y: 4.23, w: 3.55, h: 0.3, fontFace: 'Malgun Gothic', fontSize: 14, bold: true, color: C.text, align: 'center', margin: 0 });
  s.addText('한 행사에 관련된 파일을 최대 10개까지', { x: 7.22, y: 4.62, w: 3.2, h: 0.24, fontFace: 'Malgun Gothic', fontSize: 10.5, color: C.muted, align: 'center', margin: 0 });
  s.addShape(pptx.ShapeType.roundRect, { x: 5.52, y: 3.2, w: 6.75, h: 2.1, rectRadius: 0.04, fill: { color: C.white, transparency: 100 }, line: { color: C.red, width: 3 } });
  s.addShape(pptx.ShapeType.roundRect, { x: 10.13, y: 5.58, w: 1.98, h: 0.55, rectRadius: 0.04, fill: { color: C.navy }, line: { color: C.navy } });
  s.addText('Google Sheets에 기록', { x: 10.23, y: 5.76, w: 1.78, h: 0.18, fontFace: 'Malgun Gothic', fontSize: 11, bold: true, color: C.white, align: 'center', margin: 0 });
  s.addText('① 파일 영역을 누르거나 끌어놓기  ② 선택한 파일 확인  ③ 기록 버튼 누르기', { x: 5.67, y: 6.08, w: 6.25, h: 0.25, fontFace: 'Malgun Gothic', fontSize: 11.5, bold: true, color: C.red, margin: 0 });
}

// 3. Processing
{
  const s = pptx.addSlide('MANUAL');
  addTitle(s, 'STEP 03', '접수번호를 받은 뒤 자동 분석이 진행됩니다', '창을 닫아도 접수번호를 이용해 다시 진행 상태를 확인할 수 있습니다.');
  addStepPill(s, '2', '자동 분석', 0.68, 2.03);

  const flow = [
    { x: 0.75, n: '01', t: '접수번호 발급', b: '업로드가 정상 접수되면\n고유 번호가 먼저 표시됩니다.', c: C.sky, tc: C.navy },
    { x: 4.63, n: '02', t: '문서 내용 분석', b: 'AI가 공문과 명단에서\n행사정보·학생정보를 찾습니다.', c: 'E7ECF8', tc: '3C4E84' },
    { x: 8.51, n: '03', t: '시트 생성·기록', b: '행사별 탭을 만들고\n학생별 누적 현황을 갱신합니다.', c: C.greenPale, tc: C.green },
  ];
  flow.forEach((f, i) => {
    addCard(s, f.x, 2.75, 3.25, 2.05, C.white, 'C8D6E0');
    s.addShape(pptx.ShapeType.ellipse, { x: f.x + 0.25, y: 3.03, w: 0.56, h: 0.56, fill: { color: f.c }, line: { color: f.c } });
    s.addText(f.n, { x: f.x + 0.31, y: 3.22, w: 0.44, h: 0.18, fontFace: 'Malgun Gothic', fontSize: 10.5, bold: true, color: f.tc, align: 'center', margin: 0 });
    s.addText(f.t, { x: f.x + 0.28, y: 3.8, w: 2.65, h: 0.34, fontFace: 'Malgun Gothic', fontSize: 18, bold: true, color: C.text, margin: 0 });
    s.addText(f.b, { x: f.x + 0.28, y: 4.27, w: 2.65, h: 0.55, fontFace: 'Malgun Gothic', fontSize: 11.5, color: C.muted, margin: 0 });
    if (i < 2) {
      s.addShape(pptx.ShapeType.chevron, { x: f.x + 3.4, y: 3.45, w: 0.56, h: 0.56, fill: { color: '9EB4C4' }, line: { color: '9EB4C4' } });
    }
  });

  addCard(s, 0.75, 5.25, 11.0, 1.12, 'EFF6FA', 'C5D8E4');
  s.addText('진행 상태 예시', { x: 1.05, y: 5.55, w: 1.55, h: 0.25, fontFace: 'Malgun Gothic', fontSize: 12, bold: true, color: C.blue, margin: 0 });
  s.addText('문서에서 행사 정보와 학생 명단을 찾고 있습니다.', { x: 2.63, y: 5.48, w: 4.6, h: 0.32, fontFace: 'Malgun Gothic', fontSize: 15, bold: true, color: C.text, margin: 0 });
  s.addText('오래 걸리거나 실패하면 화면에 구체적인 원인이 표시됩니다.', { x: 7.08, y: 5.55, w: 4.28, h: 0.25, fontFace: 'Malgun Gothic', fontSize: 11.5, color: C.muted, margin: 0, align: 'right' });
  s.addText('접수번호는 결과 확인 전까지 보관하세요.', { x: 0.78, y: 6.62, w: 4.0, h: 0.25, fontFace: 'Malgun Gothic', fontSize: 11.5, bold: true, color: C.red, margin: 0 });
}

// 4. Spreadsheet result
{
  const s = pptx.addSlide('MANUAL');
  addTitle(s, 'STEP 04', '결과는 Google Sheets에서 두 가지 방식으로 확인합니다', '첫 번째 탭은 학생별 누적 현황, 이후 탭은 행사별 상세정보와 날짜·활동별 명단입니다.');
  addStepPill(s, '3', '결과 확인', 0.68, 2.03);

  // Left summary sheet mockup
  addCard(s, 0.68, 2.55, 6.1, 3.88, C.white, 'B9C9D5');
  s.addShape(pptx.ShapeType.rect, { x: 0.68, y: 2.55, w: 6.1, h: 0.42, fill: { color: C.green }, line: { color: C.green } });
  s.addText('학생별 참여현황', { x: 0.93, y: 2.68, w: 2.1, h: 0.18, fontFace: 'Malgun Gothic', fontSize: 12.5, bold: true, color: C.white, margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: 0.95, y: 3.2, w: 5.55, h: 0.48, fill: { color: 'EAF3E9' }, line: { color: 'A9BEA7', width: 0.6 } });
  const xCols = [0.95, 1.87, 2.8, 3.75, 4.68, 6.5];
  ['학반번호', '이름', '참여 행사 수', '참여 활동 수', '20260619_빛나는오늘'].forEach((t, i) => {
    const widths = [0.92, 0.93, 0.95, 0.93, 1.82];
    s.addText(t, { x: xCols[i] + 0.03, y: 3.34, w: widths[i] - 0.06, h: 0.18, fontFace: 'Malgun Gothic', fontSize: i === 4 ? 8.5 : 9.2, bold: true, color: C.text, align: 'center', margin: 0 });
  });
  const rows = [
    ['1103', '김하늘', '2', '3', '사진 프로젝트'],
    ['1207', '박서준', '1', '1', '부스 운영'],
    ['2315', '이다온', '3', '4', '전시 관람'],
  ];
  rows.forEach((row, r) => {
    const yy = 3.68 + r * 0.48;
    s.addShape(pptx.ShapeType.rect, { x: 0.95, y: yy, w: 5.55, h: 0.48, fill: { color: r % 2 ? 'F7FAFB' : C.white }, line: { color: 'D7E1E8', width: 0.5 } });
    const widths = [0.92, 0.93, 0.95, 0.93, 1.82];
    row.forEach((t, i) => s.addText(t, { x: xCols[i] + 0.03, y: yy + 0.15, w: widths[i] - 0.06, h: 0.18, fontFace: 'Malgun Gothic', fontSize: 9.2, color: C.text, align: 'center', margin: 0 }));
  });
  s.addShape(pptx.ShapeType.roundRect, { x: 0.93, y: 5.48, w: 4.65, h: 0.55, rectRadius: 0.04, fill: { color: C.greenPale }, line: { color: 'B8DCCF' } });
  s.addText('첫 번째 탭: 학생별 행사·프로그램 참여 이력이 누적됩니다.', { x: 1.13, y: 5.67, w: 4.25, h: 0.18, fontFace: 'Malgun Gothic', fontSize: 10.5, bold: true, color: C.green, align: 'center', margin: 0 });

  // Right event sheet mockup
  addCard(s, 7.08, 2.55, 5.55, 3.88, C.white, 'B9C9D5');
  s.addShape(pptx.ShapeType.rect, { x: 7.08, y: 2.55, w: 5.55, h: 0.42, fill: { color: C.navy }, line: { color: C.navy } });
  s.addText('20260619_빛나는오늘', { x: 7.33, y: 2.68, w: 2.7, h: 0.18, fontFace: 'Malgun Gothic', fontSize: 12.5, bold: true, color: C.white, margin: 0 });
  const info = [
    ['행사명', '빛나는 오늘 사진 프로젝트'],
    ['행사 일시', '2026. 6. 19.'],
    ['장소', '교내 스튜디오 외'],
    ['담당 부서', '진로교육부'],
  ];
  info.forEach((row, i) => {
    const yy = 3.18 + i * 0.36;
    s.addShape(pptx.ShapeType.rect, { x: 7.38, y: yy, w: 1.0, h: 0.36, fill: { color: 'E8EEF3' }, line: { color: 'CDD8E0', width: 0.5 } });
    s.addShape(pptx.ShapeType.rect, { x: 8.38, y: yy, w: 3.92, h: 0.36, fill: { color: C.white }, line: { color: 'CDD8E0', width: 0.5 } });
    s.addText(row[0], { x: 7.45, y: yy + 0.11, w: 0.86, h: 0.16, fontFace: 'Malgun Gothic', fontSize: 8.8, bold: true, color: C.text, align: 'center', margin: 0 });
    s.addText(row[1], { x: 8.5, y: yy + 0.1, w: 3.65, h: 0.16, fontFace: 'Malgun Gothic', fontSize: 8.8, color: C.text, margin: 0 });
  });
  s.addText('2026-06-19 / 사진 촬영 활동', { x: 7.4, y: 4.83, w: 2.75, h: 0.2, fontFace: 'Malgun Gothic', fontSize: 9.5, bold: true, color: C.blue, margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: 7.38, y: 5.08, w: 2.72, h: 0.35, fill: { color: C.sky }, line: { color: 'A9C5D7', width: 0.5 } });
  s.addText('학반번호', { x: 7.43, y: 5.19, w: 1.25, h: 0.16, fontFace: 'Malgun Gothic', fontSize: 8.8, bold: true, color: C.text, align: 'center', margin: 0 });
  s.addText('이름', { x: 8.74, y: 5.19, w: 1.25, h: 0.16, fontFace: 'Malgun Gothic', fontSize: 8.8, bold: true, color: C.text, align: 'center', margin: 0 });
  [['1103', '김하늘'], ['1207', '박서준']].forEach((row, i) => {
    const yy = 5.43 + i * 0.32;
    s.addShape(pptx.ShapeType.rect, { x: 7.38, y: yy, w: 2.72, h: 0.32, fill: { color: C.white }, line: { color: 'D7E1E8', width: 0.5 } });
    s.addText(row[0], { x: 7.43, y: yy + 0.1, w: 1.25, h: 0.14, fontFace: 'Malgun Gothic', fontSize: 8.5, color: C.text, align: 'center', margin: 0 });
    s.addText(row[1], { x: 8.74, y: yy + 0.1, w: 1.25, h: 0.14, fontFace: 'Malgun Gothic', fontSize: 8.5, color: C.text, align: 'center', margin: 0 });
  });
  s.addShape(pptx.ShapeType.roundRect, { x: 10.35, y: 4.83, w: 1.95, h: 0.93, rectRadius: 0.04, fill: { color: C.redPale }, line: { color: 'F1B4AD' } });
  s.addText('행사별 탭\n상단: 기본정보\n하단: 날짜·활동별 명단', { x: 10.5, y: 5.03, w: 1.65, h: 0.58, fontFace: 'Malgun Gothic', fontSize: 9.2, bold: true, color: C.red, align: 'center', margin: 0 });

  s.addText('생성 결과는 담당자가 Google Sheets에서 직접 수정할 수 있습니다.', { x: 7.1, y: 6.64, w: 5.5, h: 0.25, fontFace: 'Malgun Gothic', fontSize: 11.5, bold: true, color: C.red, align: 'right', margin: 0 });
}

pptx.writeFile({ fileName: '학교_행사자료_정리_웹앱_사용_매뉴얼.pptx' });
