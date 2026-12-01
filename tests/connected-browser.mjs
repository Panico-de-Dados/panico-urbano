import fs from "node:fs";
import { chromium, expect } from "@playwright/test";
const config = JSON.parse(fs.readFileSync(".qa.local.json", "utf8"));
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
async function login(role) {
  await page.goto("http://127.0.0.1:5173/conta");
  await page
    .getByLabel("E-mail", { exact: true })
    .fill("qa-" + role + "@panico-urbano.example");
  await page.getByLabel("Senha", { exact: true }).fill(config.password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/minhas/);
}
await login("citizen");
await page.goto("http://127.0.0.1:5173/registrar");
await page.getByLabel("Categoria", { exact: false }).selectOption("Vazamento");
await page
  .getByLabel("Título", { exact: false })
  .fill("QA navegador conectado");
await page
  .getByLabel("Descrição", { exact: false })
  .fill("Vazamento fictício para verificar o percurso completo no Supabase.");
await page.getByLabel("Bairro ou ponto", { exact: false }).fill("Além Ponte");
await page.getByRole("button", { name: "Marcar centro do mapa" }).click();
const coords = (await page.getByTestId("coordinates").textContent()).replace(
  "Ponto confirmado: ",
  "",
);
await page
  .getByLabel("Foto do problema")
  .setInputFiles("public/images/water.jpg");
await page.getByRole("button", { name: "Revisar ocorrência" }).click();
await page.getByRole("button", { name: "Confirmar e enviar" }).click();
await expect(
  page.getByRole("heading", { name: "Ocorrência registrada!" }),
).toBeVisible({ timeout: 20000 });
await page
  .getByRole("link", { name: "Acompanhar ocorrência", exact: true })
  .click();
const detail = page.url();
await expect(page.getByTestId("detail-coordinates")).toHaveText(coords);
await page.reload();
await expect(page.getByTestId("detail-coordinates")).toHaveText(coords);
await login("admin");
await page.goto(detail);
await page
  .getByRole("combobox", { name: "Moderação", exact: true })
  .selectOption("Publicada");
await page
  .getByRole("combobox", { name: "Andamento", exact: true })
  .selectOption("Resolvido");
await page
  .getByLabel("Nota pública", { exact: false })
  .fill("Verificação real de UI, Auth, Storage e banco concluída.");
await page.getByRole("button", { name: "Salvar atualização" }).click();
await expect(
  page
    .locator(".timeline")
    .getByText("Verificação real de UI, Auth, Storage e banco concluída."),
).toBeVisible({ timeout: 20000 });
await login("citizen");
await page.goto(detail);
await expect(
  page
    .locator(".timeline")
    .getByText("Verificação real de UI, Auth, Storage e banco concluída."),
).toBeVisible();
await page.screenshot({
  path: "docs/screenshots/supabase-conectado-desktop.png",
  fullPage: true,
});
await page.setViewportSize({ width: 390, height: 844 });
await page.screenshot({
  path: "docs/screenshots/supabase-conectado-mobile.png",
  fullPage: true,
});
expect(errors).toEqual([]);
fs.writeFileSync(
  "docs/tests/connected-browser.json",
  JSON.stringify(
    {
      executedAt: new Date().toISOString(),
      status: "PASS",
      flow: [
        "login real",
        "registro com upload privado",
        "finalização",
        "reload e coordenadas",
        "login da equipe",
        "publicação e resolução",
        "login cidadão e histórico",
      ],
      coordinates: coords,
      errors,
    },
    null,
    2,
  ),
);
console.log(
  "PASS fluxo real de navegador -> Supabase Auth -> Storage -> PostgreSQL -> histórico",
);
await browser.close();
