export function summarizeLocation(value: string) {
  const parts = value
    .split(/\s*(?:\r?\n|;|\/|\s+및\s+)\s*/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length <= 1) return (parts[0] || "").replace(/\s+/g, " ");
  const first = parts[0].replace(/\s+외(?:\s+\d+곳)?$/, "").trim();
  return first ? `${first} 외` : "";
}

export function toBulletStyle(value: string) {
  const items = value
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-*•·]+\s*/, "").trim())
    .filter(Boolean);

  return items.map((item) => `• ${item}`).join("\n");
}
