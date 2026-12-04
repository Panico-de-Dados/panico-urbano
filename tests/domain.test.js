import test from "node:test";
import assert from "node:assert/strict";
import {
  validateReport,
  validatePhoto,
  filterReports,
  metrics,
} from "../src/domain.js";
const valid = {
  category: "Buraco na via",
  title: "Buraco na rua",
  description: "Um buraco dificulta o trânsito na rua.",
  neighborhood: "Centro",
  point: [-23.5015, -47.4526],
};
test("valida campos e exige pino confirmado", () => {
  assert.deepEqual(validateReport(valid), {});
  assert.ok(validateReport({ ...valid, point: null }).point);
  assert.ok(validateReport({ ...valid, point: [NaN, 0] }).point);
  assert.ok(validateReport({ ...valid, point: [-91, 0] }).point);
  assert.match(validateReport({ ...valid, point: [-23.5475, -47.4375] }).point, /dentro de Sorocaba/);
  assert.match(validateReport({ ...valid, point: [-23.5505, -46.6333] }).point, /dentro de Sorocaba/);
  assert.ok(validateReport({ ...valid, title: "  " }).title);
  assert.match(validateReport({ ...valid, category: "Outros", title: "  " }).title, /qual é o problema/);
  assert.deepEqual(validateReport({ ...valid, category: "Outros", title: "Galho na calçada" }), {});
  assert.ok(validateReport({ ...valid, description: "curto" }).description);
});
test("foto aceita apenas tipos e tamanho permitidos", () => {
  assert.equal(validatePhoto({ type: "image/png", size: 100 }), "");
  assert.ok(validatePhoto({ type: "image/svg+xml", size: 100 }));
  assert.ok(validatePhoto({ type: "image/jpeg", size: 5242881 }));
  assert.equal(validatePhoto({ type: "image/jpeg", size: 10485760 }, 10), "");
  assert.ok(validatePhoto({ type: "image/jpeg", size: 10485761 }, 10));
});
test("filtros combinam busca, data, bairro, categoria e andamento", () => {
  const rows = [
    {
      ...valid,
      protocol: "PU-1",
      created_at: "2026-12-01T12:00:00Z",
      status: "Em análise",
      moderation: "Pendente",
    },
    {
      ...valid,
      title: "Outro buraco",
      protocol: "PU-2",
      created_at: "2026-11-20T12:00:00Z",
      status: "Resolvido",
      moderation: "Publicada",
    },
  ];
  assert.equal(
    filterReports(rows, {
      search: "CENTRO",
      from: "2026-12-01",
      status: "Em análise",
    }).length,
    1,
  );
  assert.equal(filterReports(rows, { search: "inexistente" }).length, 0);
  assert.equal(
    filterReports(rows, {
      moderation: "Publicada",
      category: "Buraco na via",
      to: "2026-11-30",
    }).length,
    1,
  );
  assert.deepEqual(metrics(rows), {
    total: 2,
    analysis: 1,
    progress: 0,
    resolved: 1,
  });
});
