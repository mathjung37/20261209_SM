export const SUPPORTED_EXTENSIONS = ["pdf", "png", "jpg", "jpeg", "webp", "hwpx", "docx", "xlsx"] as const;
export const ACCEPTED_FILE_TYPES = SUPPORTED_EXTENSIONS.map((extension) => `.${extension}`).join(",");
export const MAX_UPLOAD_FILES = 10;
export const MAX_UPLOAD_FILE_BYTES = 12 * 1024 * 1024;
export const MAX_UPLOAD_TOTAL_BYTES = 20 * 1024 * 1024;

type UploadFile = { name: string; size: number };

function extension(name: string) {
  return name.split(".").pop()?.toLowerCase() || "";
}

export function validateSelectedFiles(files: UploadFile[]) {
  if (!files.length) return "업로드할 파일을 선택해 주세요.";
  if (files.length > MAX_UPLOAD_FILES) return `파일은 최대 ${MAX_UPLOAD_FILES}개까지 올릴 수 있습니다.`;

  const unsupported = files.filter((file) => !SUPPORTED_EXTENSIONS.includes(extension(file.name) as never));
  if (unsupported.length) {
    return `지원하지 않는 파일: ${unsupported.map((file) => file.name).join(", ")}\n지원 형식: PDF, PNG, JPG, WEBP, HWPX, DOCX, XLSX`;
  }

  const oversized = files.find((file) => file.size > MAX_UPLOAD_FILE_BYTES);
  if (oversized) return `${oversized.name}: 파일 하나는 12MB를 넘을 수 없습니다.`;

  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > MAX_UPLOAD_TOTAL_BYTES) return "한 행사에 올리는 전체 파일 크기는 20MB를 넘을 수 없습니다.";
  return "";
}
