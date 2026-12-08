import { z } from "zod";

export const studentSchema = z.object({
  classNumber: z.string(),
  name: z.string(),
});

export const rosterGroupSchema = z.object({
  date: z.string(),
  activity: z.string(),
  students: z.array(studentSchema),
});

export const eventDataSchema = z.object({
  eventName: z.string(),
  shortProgramName: z.string(),
  tabDate: z.string(),
  eventStart: z.string(),
  eventEnd: z.string(),
  location: z.string(),
  department: z.string(),
  contacts: z.array(z.string()),
  purpose: z.string(),
  documentNumber: z.string(),
  notes: z.string(),
  groups: z.array(rosterGroupSchema),
});

export type EventData = z.infer<typeof eventDataSchema>;
export type RosterGroup = z.infer<typeof rosterGroupSchema>;

export const eventJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "eventName", "shortProgramName", "tabDate", "eventStart", "eventEnd",
    "location", "department", "contacts", "purpose", "documentNumber", "notes", "groups",
  ],
  properties: {
    eventName: { type: "string", description: "공문에 기재된 공식 행사명" },
    shortProgramName: { type: "string", description: "탭 이름에 쓸 짧은 프로그램명" },
    tabDate: { type: "string", description: "행사 시작일 YYYYMMDD. 날짜를 찾지 못하면 빈 문자열" },
    eventStart: { type: "string", description: "공문에 기재된 행사 시작 일시 표현" },
    eventEnd: { type: "string", description: "여러 날 행사 종료 일시. 당일 행사면 빈 문자열" },
    location: { type: "string", description: "장소가 하나면 그대로, 여러 곳이면 첫 장소 뒤에 ' 외'를 붙인 표현" },
    department: { type: "string" },
    contacts: { type: "array", items: { type: "string" } },
    purpose: { type: "string", description: "핵심만 짧게 정리한 개조식 행사 목적 또는 주요 내용. 각 줄은 '• '로 시작" },
    documentNumber: { type: "string", description: "관련 공문 번호" },
    notes: { type: "string", description: "추가 참고 내용을 짧게 정리한 개조식 표현. 각 줄은 '• '로 시작" },
    groups: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["date", "activity", "students"],
        properties: {
          date: { type: "string", description: "공문에 기록된 날짜 표현" },
          activity: { type: "string", description: "공문에 기록된 활동 내용" },
          students: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["classNumber", "name"],
              properties: {
                classNumber: { type: "string", description: "4자리 학반번호 또는 빈 문자열" },
                name: { type: "string", description: "학생 이름 또는 빈 문자열" },
              },
            },
          },
        },
      },
    },
  },
} as const;
