import fs from "node:fs";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
const config = JSON.parse(fs.readFileSync(".qa.local.json", "utf8"));
const make = () =>
  createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const citizen = make(),
  admin = make(),
  other = make(),
  anon = make();
const results = [];
function ok(name, condition) {
  assert.ok(condition, name);
  results.push({ name, result: "PASS" });
  console.log("PASS " + name);
}
for (const [role, c] of Object.entries({ citizen, admin, other })) {
  const { error } = await c.auth.signInWithPassword({
    email: "qa-" + role + "@panico-urbano.example",
    password: config.password,
  });
  assert.ifError(error);
}
const id = crypto.randomUUID(),
  payload = {
    p_id: id,
    p_category: "Buraco na via",
    p_title: "QA fluxo real Supabase",
    p_description: "Relato de teste automatizado de integração real.",
    p_neighborhood: "Centro",
    p_latitude: -23.503123,
    p_longitude: -47.454321,
    p_anonymous: true,
  };
const { data: r, error: re } = await citizen.rpc("reserve_report", payload);
assert.ifError(re);
ok("reserva autenticada cria rascunho privado", r.submitted === false);
const path = "report/" + id + "/photo";
const photo = fs.readFileSync("public/images/pothole.jpg");
let res = await citizen.storage
  .from("report-photos")
  .upload(path, photo, { contentType: "image/jpeg" });
assert.ifError(res.error);
res = await anon.storage.from("report-photos").createSignedUrl(path, 60);
ok("visitante não acessa foto pendente", !!res.error);
res = await other.storage.from("report-photos").createSignedUrl(path, 60);
ok("outro cidadão não acessa foto pendente", !!res.error);
res = await citizen.rpc("finalize_report", { p_id: id, p_photo_path: path });
assert.ifError(res.error);
const protocol = res.data.protocol;
ok("foto publica automaticamente sem verificar", res.data.moderation === "Publicada" && res.data.verified === false);
res = await citizen.rpc("finalize_report", { p_id: id, p_photo_path: path });
assert.ifError(res.error);
ok(
  "finalização repetida mantém protocolo e não duplica",
  res.data.protocol === protocol,
);
res = await anon.from("visible_reports").select("id").eq("id", id);
ok("visitante sem sessão não lê relatos", Boolean(res.error));
res = await other.from("visible_reports").select("owner_id,author_name").eq("id", id).single();
assert.ifError(res.error);
ok("outro cidadão vê relato anônimo sem identificar o autor", !res.data.owner_id && !res.data.author_name);
res = await admin.from("visible_reports").select("owner_id,author_name").eq("id", id).single();
assert.ifError(res.error);
ok("administrador identifica o autor", res.data.owner_id === r.owner_id && Boolean(res.data.author_name));
const changes = {
  p_id: id,
  p_status: "Em andamento",
  p_moderation: "Publicada",
  p_note: "Atualização pública de QA",
  p_rejection_reason: null,
  p_internal_note: "SEGREDO_INTERNO_QA",
  p_verified: true,
};
res = await citizen.rpc("moderate_report", changes);
ok("cidadão não pode moderar via RPC", !!res.error);
res = await citizen
  .from("profiles")
  .update({ role: "admin" })
  .eq("id", r.owner_id);
ok("cidadão não pode elevar o próprio papel", !!res.error);
res = await citizen
  .from("reports")
  .update({ moderation: "Publicada" })
  .eq("id", id);
ok("atualização direta de relato é negada", !!res.error);
res = await admin.rpc("moderate_report", changes);
assert.ifError(res.error);
res = await other.from("visible_reports").select("*").eq("id", id);
assert.ifError(res.error);
ok(
  "publicação libera relato com coordenadas exatas",
  res.data.length === 1 &&
    res.data[0].latitude === payload.p_latitude &&
    res.data[0].longitude === payload.p_longitude && res.data[0].verified === true,
);
res = await other
  .from("report_history")
  .select("status,note,actor")
  .eq("report_id", id);
assert.ifError(res.error);
ok(
  "histórico tem registro único e atualização atômica",
  res.data.length === 2 && res.data.some((h) => h.status === "Em andamento"),
);
res = await anon.from("internal_notes").select("*");
ok("visitante não acessa notas internas", !!res.error || res.data.length === 0);
res = await citizen.from("internal_notes").select("*");
assert.ifError(res.error);
ok("cidadão não acessa notas internas", res.data.length === 0);
res = await other.storage.from("report-photos").createSignedUrl(path, 60);
assert.ifError(res.error);
ok("foto publicada pode ser consultada", !!res.data.signedUrl);
res = await citizen.storage
  .from("report-photos")
  .upload(path, photo, { contentType: "image/jpeg", upsert: true });
ok("foto publicada não pode ser substituída pelo autor", !!res.error);
res = await admin.rpc("moderate_report", {
  ...changes,
  p_status: "Resolvido",
  p_note: "x".repeat(2001),
});
ok("nota inválida rejeita transação", !!res.error);
res = await other.from("visible_reports").select("status").eq("id", id).single();
assert.ifError(res.error);
ok(
  "falha no histórico não altera andamento",
  res.data.status === "Em andamento",
);
res = await admin.rpc("moderate_report", {
  ...changes,
  p_moderation: "Recusada",
  p_rejection_reason: "Relato apenas de teste",
});
assert.ifError(res.error);
res = await citizen.from("report_private").select("*").eq("report_id", id);
assert.ifError(res.error);
ok(
  "autor consulta motivo da recusa",
  res.data[0].rejection_reason === "Relato apenas de teste",
);
res = await other.from("report_private").select("*").eq("report_id", id);
assert.ifError(res.error);
ok("outro cidadão não consulta motivo da recusa", res.data.length === 0);
res = await citizen.rpc("reserve_report", {
  ...payload,
  p_id: crypto.randomUUID(),
  p_latitude: -23.5475,
  p_longitude: -47.4375,
});
ok("banco rejeita ponto fora de Sorocaba", !!res.error);
fs.mkdirSync("docs/tests", { recursive: true });
fs.writeFileSync(
  "docs/tests/supabase-results.json",
  JSON.stringify(
    {
      executedAt: new Date().toISOString(),
      project: "pfllltukdzinwrdbfnlt",
      results,
    },
    null,
    2,
  ),
);
fs.writeFileSync(
  "test-results/qa-report.json",
  JSON.stringify({ id, path, protocol }),
);
for (const c of [citizen, admin, other]) await c.auth.signOut();
