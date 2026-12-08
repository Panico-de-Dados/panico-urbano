import { test, expect } from "@playwright/test";
async function login(page, role = "cidadão") {
  await page.goto("/conta");
  await page
    .getByRole("button", { name: "Entrar como " + role, exact: true })
    .click();
}
async function fill(page) {
  await page
    .getByLabel("Categoria", { exact: false })
    .selectOption("Buraco na via");
  await page
    .getByLabel("Título", { exact: false })
    .fill("Buraco de teste no Centro");
  await page
    .getByLabel("Descrição", { exact: false })
    .fill("O asfalto está danificado próximo ao cruzamento.");
  await page.getByLabel("Bairro ou ponto", { exact: false }).fill("Centro");
  await page.getByRole("button", { name: "Marcar centro do mapa" }).click();
  await page
    .locator(".leaflet-container")
    .click({ position: { x: 140, y: 120 } });
}
test("percurso cidadão, falha, publicação e acompanhamento", async ({
  page,
}, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "PÂNICO URBANO", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("inicio.png"),
    fullPage: true,
  });
  await page.goto("/registrar");
  await page.getByRole("button", { name: "Revisar ocorrência" }).click();
  await expect(page.getByText("Selecione uma categoria.")).toBeVisible();
  await fill(page);
  const coordinates = await page.getByTestId("coordinates").textContent();
  await page
    .getByLabel("Foto do problema")
    .setInputFiles("public/images/pothole.jpg");
  await page.screenshot({
    path: info.outputPath("registro.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Revisar ocorrência" }).click();
  await page.getByRole("button", { name: "Entrar para enviar" }).click();
  await page
    .getByRole("button", { name: "Entrar como cidadão", exact: true })
    .click();
  await expect(page.getByLabel("Título", { exact: false })).toHaveValue(
    "Buraco de teste no Centro",
  );
  await page.getByRole("button", { name: "Revisar ocorrência" }).click();
  await page.getByText("Ferramenta de teste da demonstração").click();
  await page
    .getByRole("button", { name: "Simular falha no próximo envio" })
    .click();
  await page.getByRole("button", { name: "Confirmar e enviar" }).click();
  await expect(page.getByRole("alert")).toContainText("Falha simulada");
  await page.getByRole("button", { name: "Confirmar e enviar" }).click();
  await expect(
    page.getByRole("heading", { name: "Ocorrência registrada!" }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Acompanhar ocorrência", exact: true })
    .click();
  const detail = page.url();
  await expect(page.getByTestId("detail-coordinates")).toHaveText(
    coordinates.replace("Ponto confirmado: ", ""),
  );
  await page.reload();
  await expect(page.getByTestId("detail-coordinates")).toHaveText(
    coordinates.replace("Ponto confirmado: ", ""),
  );
  await expect(
    page.getByRole("link", { name: "Abrir no Google Maps" }),
  ).toHaveAttribute("href", /query=-23/);
  await login(page, "equipe");
  await page.goto(detail);
  await page
    .getByRole("combobox", { name: "Moderação", exact: true })
    .selectOption("Publicada");
  await page
    .getByRole("combobox", { name: "Andamento", exact: true })
    .selectOption("Em andamento");
  await page
    .getByLabel("Nota pública", { exact: false })
    .fill("A equipe verificou o local e registrou o andamento.");
  await page
    .getByLabel("Nota interna", { exact: false })
    .fill("Nota interna que não deve aparecer ao cidadão.");
  await page.getByRole("button", { name: "Salvar atualização" }).click();
  await expect(
    page.getByText("A equipe verificou o local e registrou o andamento."),
  ).toBeVisible();
  await page.goto("/admin");
  await page.screenshot({
    path: info.outputPath("admin.png"),
    fullPage: true,
  });
  await login(page);
  await page.goto(detail);
  await expect(
    page.getByText("A equipe verificou o local e registrou o andamento."),
  ).toBeVisible();
  await expect(
    page.getByText("Nota interna que não deve aparecer ao cidadão."),
  ).toHaveCount(0);
  await page.screenshot({
    path: info.outputPath("detalhe.png"),
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
test("GPS negado, foto inválida, mapa sem resultados e links diretos", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_ok, fail) =>
      fail({ code: 1, message: "Negado" });
  });
  await page.goto("/registrar");
  await page.getByRole("button", { name: "Usar minha localização" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Não foi possível acessar o GPS",
  );
  await page.getByLabel("Foto do problema").setInputFiles({
    name: "invalido.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("nao e imagem"),
  });
  await expect(
    page.getByText("Envie uma imagem JPG, PNG ou WebP."),
  ).toBeVisible();
  await fill(page);
  await page.getByRole("button", { name: "Revisar ocorrência" }).click();
  await expect(page.getByTestId("review-coordinates")).toContainText("-23.");
  await page.goto("/mapa");
  await page
    .getByRole("textbox", { name: "Buscar ocorrências" })
    .fill("nada-com-esse-nome");
  await expect(page.getByText("Nenhuma ocorrência encontrada")).toBeVisible();
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await page.screenshot({
    path: info.outputPath("mapa.png"),
    fullPage: true,
  });
  await page.goto("/ocorrencias/demo-1");
  await expect(
    page.getByRole("heading", { name: "Buraco na Rua da Penha" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Buraco na Rua da Penha" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});
test("GPS simulado não confirma automaticamente o problema", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: -23.51,
    longitude: -47.46,
    accuracy: 20,
  });
  await page.goto("/registrar");
  await page.getByRole("button", { name: "Usar minha localização" }).click();
  await expect(page.getByRole("status")).toContainText("20 m");
  await expect(page.getByText("Nenhum ponto confirmado.")).toBeVisible();
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "Marcar centro do mapa" }).click();
  const text = await page.getByTestId("coordinates").textContent();
  expect(Math.abs(Number(text.match(/-23\.\d+/)[0]) + 23.51)).toBeLessThan(
    0.001,
  );
});

test("registro abre na rede local sem APIs exclusivas de HTTPS", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(Crypto.prototype, "randomUUID", { value: undefined });
    Object.defineProperty(navigator, "mediaDevices", { value: undefined });
  });
  await page.goto("/registrar");
  await expect(
    page.getByRole("heading", { name: "Registrar ocorrência" }),
  ).toBeVisible();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Tirar foto", exact: true }).click();
  const native = await chooser;
  expect(await native.element().getAttribute("capture")).toBe("environment");
  await native.setFiles("public/images/pothole.jpg");
  await expect(page.getByAltText("Prévia da foto escolhida")).toBeVisible();
  const id = await page.evaluate(
    () => JSON.parse(localStorage.getItem("pu-draft-v1")).id,
  );
  expect(id).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
});
