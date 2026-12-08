import dotenv from "dotenv";
import cors from "cors";
import express from "express";
import multer from "multer";
import { analyzeEventFiles } from "../lib/openai-analysis";
import { MAX_FILE_BYTES, MAX_FILES, validateFiles, type InputFile } from "../lib/file-inputs";
import { createEventSheet, getProgramSheet, listProgramSheets } from "../lib/google-sheets";

dotenv.config({ path: ".env.local" });
dotenv.config();

const app = express();
const port = Number(process.env.PORT || 8080);
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("허용되지 않은 웹사이트에서 보낸 요청입니다."));
  },
  methods: ["GET", "POST", "OPTIONS"],
}));
app.use(express.json({ limit: "1mb" }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: MAX_FILES, fileSize: MAX_FILE_BYTES },
});

const RATE_WINDOW = 60 * 60 * 1000;
const RATE_MAX = 8;
const attempts = new Map<string, number[]>();

function rateLimit(request: express.Request, response: express.Response, next: express.NextFunction) {
  const key = request.ip || "unknown";
  const now = Date.now();
  const recent = (attempts.get(key) || []).filter((time) => now - time < RATE_WINDOW);
  if (recent.length >= RATE_MAX) {
    response.status(429).json({ ok: false, error: "요청이 많습니다. 한 시간 뒤 다시 시도해 주세요." });
    return;
  }
  recent.push(now);
  attempts.set(key, recent);
  next();
}

app.get("/health", (_request, response) => response.json({ ok: true }));

app.get("/api/programs", async (_request, response) => {
  try {
    response.json({ ok: true, programs: await listProgramSheets() });
  } catch (error) {
    console.error(error);
    response.status(500).json({ ok: false, error: "프로그램 목록을 불러오지 못했습니다. Google Sheets 연결 설정을 확인해 주세요." });
  }
});

app.get("/api/programs/:sheetId", async (request, response) => {
  try {
    const sheetId = Number(request.params.sheetId);
    if (!Number.isInteger(sheetId)) return response.status(400).json({ ok: false, error: "잘못된 프로그램 번호입니다." });
    response.json({ ok: true, ...(await getProgramSheet(sheetId)) });
  } catch (error) {
    response.status(500).json({ ok: false, error: error instanceof Error ? error.message : "프로그램 조회 실패" });
  }
});

app.post("/api/process", rateLimit, upload.array("files", MAX_FILES), async (request, response) => {
  try {
    const uploads = (request.files || []) as Express.Multer.File[];
    const files: InputFile[] = uploads.map((file) => ({
      name: file.originalname,
      type: file.mimetype,
      size: file.size,
      buffer: file.buffer,
    }));
    validateFiles(files);
    const event = await analyzeEventFiles(files);
    const result = await createEventSheet(event);
    response.json({ ok: true, ...result });
  } catch (error) {
    console.error(error);
    response.status(500).json({
      ok: false,
      error: error instanceof Error ? error.message : "자료 처리 중 오류가 발생했습니다.",
    });
  }
});

app.use((error: Error, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  response.status(400).json({ ok: false, error: error.message });
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Backend listening on http://localhost:${port}`);
});
