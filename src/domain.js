export const categories = [
  "Buraco na via",
  "Iluminação pública",
  "Descarte irregular",
  "Vazamento",
  "Outros",
];
export const statuses = [
  "Registrado",
  "Em análise",
  "Em andamento",
  "Resolvido",
];
export const moderations = ["Pendente", "Publicada", "Recusada"];
export const center = [-23.5015, -47.4526];
export function createReportId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // getRandomValues is also available over HTTP on the local network.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}
export function validateReport(d) {
  const errors = {};
  if (!categories.includes(d.category))
    errors.category = "Selecione uma categoria.";
  if (!d.title?.trim() || d.title.trim().length < 5)
    errors.title = "Escreva um título com pelo menos 5 caracteres.";
  if (d.title?.length > 120) errors.title = "Use até 120 caracteres.";
  if (!d.description?.trim() || d.description.trim().length < 15)
    errors.description = "Descreva o problema com pelo menos 15 caracteres.";
  if (d.description?.length > 3000)
    errors.description = "Use até 3.000 caracteres.";
  if (!d.neighborhood?.trim())
    errors.neighborhood = "Informe o bairro ou uma referência.";
  if (d.neighborhood?.length > 160)
    errors.neighborhood = "Use até 160 caracteres.";
  if (
    !d.point ||
    !Number.isFinite(d.point[0]) ||
    !Number.isFinite(d.point[1]) ||
    Math.abs(d.point[0]) > 90 ||
    Math.abs(d.point[1]) > 180
  )
    errors.point = "Marque e confirme o local do problema no mapa.";
  return errors;
}
export function validatePhoto(file, maxMegabytes = 5) {
  if (!file) return "";
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    return "Envie uma imagem JPG, PNG ou WebP.";
  if (file.size > maxMegabytes * 1024 * 1024)
    return `A foto deve ter no máximo ${maxMegabytes} MB.`;
  return "";
}
const reportDay = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "America/Sao_Paulo",
});

export function filterReports(rows, f = {}) {
  const q = (f.search || "").trim().toLocaleLowerCase("pt-BR");
  return rows.filter(
    (r) =>
      (!q ||
        (r.title + " " + r.neighborhood + " " + r.protocol)
          .toLocaleLowerCase("pt-BR")
          .includes(q)) &&
      (!f.category || r.category === f.category) &&
      (!f.status || r.status === f.status) &&
      (!f.moderation || r.moderation === f.moderation) &&
      (!f.neighborhood ||
        r.neighborhood.toLowerCase().includes(f.neighborhood.toLowerCase())) &&
      (!f.from || reportDay.format(new Date(r.created_at)) >= f.from) &&
      (!f.to || reportDay.format(new Date(r.created_at)) <= f.to),
  );
}
export function metrics(rows) {
  return {
    total: rows.length,
    analysis: rows.filter((r) => r.status === "Em análise").length,
    progress: rows.filter((r) => r.status === "Em andamento").length,
    resolved: rows.filter((r) => r.status === "Resolvido").length,
  };
}
export const date = (value) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(value));
export const statusClass = (s) =>
  ({
    Registrado: "registered",
    "Em análise": "analysis",
    "Em andamento": "progress",
    Resolvido: "resolved",
    Pendente: "analysis",
    Publicada: "resolved",
    Recusada: "rejected",
  })[s] || "registered";
