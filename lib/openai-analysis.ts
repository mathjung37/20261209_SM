import OpenAI from "openai";
import { eventDataSchema, eventJsonSchema, type EventData } from "./schema";
import { extractHwpx, fileExtension, mimeFor, type InputFile } from "./file-inputs";
import { summarizeLocation, toBulletStyle } from "./event-format";

export async function analyzeEventFiles(files: InputFile[]): Promise<EventData> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY가 설정되지 않았습니다. .env.local 파일에 입력해 주세요.");
  }
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const currentYear = new Date().getFullYear();
  const content: Array<Record<string, unknown>> = [];

  content.push({
    type: "input_text",
    text: [
      "첨부된 파일들은 모두 하나의 학교 행사에 관한 자료다.",
      "기준 공문, 별첨, 학생 명단을 자동으로 구분하고 서로 보완해서 한 행사 데이터로 정리하라.",
      `연도가 생략된 날짜는 ${currentYear}년으로 해석하라.`,
      "확인되는 자료만 기록하고 근거 없는 정보는 빈 문자열로 둔다.",
      "당일 행사는 eventEnd를 반드시 빈 문자열로 둔다.",
      "담당자가 여러 명이면 contacts 배열에 문서 순서대로 각각 넣는다.",
      "장소가 여러 곳이면 문서에서 가장 먼저 나오는 장소만 쓰고 뒤에 ' 외'를 붙인다. 예: 광신방송예술고 스튜디오 외.",
      "purpose와 notes는 긴 문장 대신 핵심만 짧은 개조식으로 작성한다. 항목이 여러 개면 한 줄에 하나씩 쓰고 각 줄을 '• '로 시작한다.",
      "날짜와 활동 내용의 조합마다 별도 groups 항목을 만든다. 날짜가 같아도 활동이 다르면 합치지 않는다.",
      "학생은 학반번호 또는 이름 중 하나만 확인되어도 포함하고, 없는 값은 빈 문자열로 둔다.",
      "학반번호는 가능한 경우 4자리 문자열로 분리한다. 이름과 학반번호를 한 셀에서 읽어도 두 필드로 나눈다.",
      "같은 학생이 서로 다른 날짜나 활동에 있으면 각 groups에 모두 남긴다.",
      "공문과 명단에 기록된 순서와 구분을 최대한 유지하고 임의로 학생을 다른 활동으로 옮기지 않는다.",
      "tabDate는 행사 시작일을 YYYYMMDD로 작성한다.",
      "shortProgramName은 탭 이름에 쓸 수 있도록 핵심 프로그램명만 짧게 작성한다.",
    ].join("\n"),
  });

  for (const file of files) {
    const buffer = file.buffer;
    const ext = fileExtension(file.name);

    if (["png", "jpg", "jpeg", "webp"].includes(ext)) {
      content.push({
        type: "input_image",
        image_url: `data:${mimeFor(file.name, file.type)};base64,${buffer.toString("base64")}`,
        detail: "high",
      });
      content.push({ type: "input_text", text: `앞 이미지의 파일명: ${file.name}` });
      continue;
    }

    if (ext === "hwpx") {
      const hwpx = await extractHwpx(buffer);
      content.push({
        type: "input_text",
        text: `HWPX 파일명: ${file.name}\n\n[추출된 문서 텍스트]\n${hwpx.text}`,
      });
      for (const image of hwpx.images) {
        content.push({
          type: "input_image",
          image_url: `data:${mimeFor(image.name)};base64,${image.data.toString("base64")}`,
          detail: "high",
        });
      }
      continue;
    }

    content.push({
      type: "input_file",
      filename: file.name,
      file_data: `data:${mimeFor(file.name, file.type)};base64,${buffer.toString("base64")}`,
      ...(ext === "pdf" ? { detail: "high" } : {}),
    });
  }

  const response = await client.responses.create({
    model: process.env.OPENAI_MODEL || "gpt-6.2-sol",
    store: false,
    input: [{ role: "user", content: content as never }],
    text: {
      format: {
        type: "json_schema",
        name: "school_event_record",
        strict: true,
        schema: eventJsonSchema,
      },
    },
  });

  if (!response.output_text) throw new Error("GPT가 분석 결과를 반환하지 않았습니다.");
  const parsed = eventDataSchema.parse(JSON.parse(response.output_text));
  parsed.location = summarizeLocation(parsed.location);
  parsed.purpose = toBulletStyle(parsed.purpose);
  parsed.notes = toBulletStyle(parsed.notes);
  parsed.groups = parsed.groups
    .map((group) => ({
      ...group,
      students: group.students.filter((student) => student.classNumber.trim() || student.name.trim()),
    }))
    .filter((group) => group.date.trim() || group.activity.trim() || group.students.length);
  return parsed;
}
