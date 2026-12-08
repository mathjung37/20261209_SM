import JSZip from "jszip";

export const ALLOWED_EXTENSIONS = new Set(["pdf", "png", "jpg", "jpeg", "webp", "hwpx", "docx", "xlsx"]);
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 60 * 1024 * 1024;
export const MAX_FILES = 10;

export type InputFile = {
  name: string;
  type: string;
  size: number;
  buffer: Buffer;
};

function extension(name: string) {
  return name.split(".").pop()?.toLowerCase() || "";
}

function decodeEntities(value: string) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)));
}

export function xmlToReadableText(xml: string) {
  return decodeEntities(
    xml
      .replace(/<\/[^>]*?(?:tr|p|section)>/gi, "\n")
      .replace(/<\/[^>]*?(?:tc|cell)>/gi, "\t")
      .replace(/<[^>]+>/g, "")
      .replace(/\r/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );
}

export async function extractHwpx(buffer: Buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const sectionFiles = Object.values(zip.files)
    .filter((item) => !item.dir && /(^|\/)Contents\/section\d+\.xml$/i.test(item.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

  const textParts: string[] = [];
  for (const item of sectionFiles) {
    const xml = await item.async("text");
    textParts.push(xmlToReadableText(xml));
  }

  const imageFiles = Object.values(zip.files)
    .filter((item) => !item.dir && /(^|\/)BinData\/.*\.(png|jpe?g|webp)$/i.test(item.name))
    .slice(0, 12);
  const images = await Promise.all(
    imageFiles.map(async (item) => ({ name: item.name, data: Buffer.from(await item.async("uint8array")) })),
  );

  return { text: textParts.join("\n\n").slice(0, 160_000), images };
}

export function validateFiles(files: InputFile[]) {
  if (!files.length) throw new Error("업로드할 파일을 선택해 주세요.");
  if (files.length > MAX_FILES) throw new Error(`파일은 최대 ${MAX_FILES}개까지 올릴 수 있습니다.`);
  let total = 0;
  for (const file of files) {
    if (!ALLOWED_EXTENSIONS.has(extension(file.name))) {
      throw new Error(`${file.name}: 지원하지 않는 파일 형식입니다.`);
    }
    if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name}: 파일 하나는 25MB를 넘을 수 없습니다.`);
    total += file.size;
  }
  if (total > MAX_TOTAL_BYTES) throw new Error("전체 파일 크기는 60MB를 넘을 수 없습니다.");
}

export function mimeFor(name: string, fallback = "application/octet-stream") {
  const ext = extension(name);
  const map: Record<string, string> = {
    pdf: "application/pdf",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
  return map[ext] || fallback;
}

export function fileExtension(name: string) {
  return extension(name);
}
