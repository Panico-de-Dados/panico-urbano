import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("https://photon.komoot.io/reverse?*", (route) => route.fulfill({
    json: { features: [{ properties: { type: "street", name: "Rua Quinze de Novembro", city: "Sorocaba", state: "São Paulo" } }] },
  }));
});
const citizenEmail = "marina@exemplo.test";
const demoPassword = "senha-demo-123";

async function signup(page) {
  await page.getByLabel("Nome completo").fill("Marina Silva");
  await page.getByLabel("E-mail", { exact: true }).fill(citizenEmail);
  await page.getByLabel("Senha", { exact: true }).fill(demoPassword);
  await page.getByLabel("Confirmar senha", { exact: true }).fill(demoPassword);
  await page.getByRole("checkbox", { name: /aceito os Termos/ }).check();
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
}

async function login(page, role = "cidadão") {
  if (role !== "cidadão") {
    await page.evaluate((teamRole) => {
      sessionStorage.removeItem("pu-session-v2");
      localStorage.setItem("pu-session-v2", JSON.stringify({
        id: "qa-" + teamRole, name: "Equipe de teste", role: teamRole,
      }));
    }, role === "equipe" ? "admin" : "reviewer");
    await page.goto(role === "equipe" ? "/admin" : "/revisao");
    return;
  }

  await page.goto("/conta");
  const hasAccount = await page.evaluate(() => Boolean(localStorage.getItem("pu-demo-accounts")));
  await page.goto(hasAccount ? "/conta" : "/conta?modo=cadastro");
  if (hasAccount) {
    await page.getByLabel("E-mail", { exact: true }).fill(citizenEmail);
    await page.getByLabel("Senha", { exact: true }).fill(demoPassword);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
  } else {
    await signup(page);
  }
  await expect(page).toHaveURL(/\/$/);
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
  await expect(page).toHaveURL(/\/mapa$/);
  await expect(page.getByRole("heading", { name: "Mapa de ocorrências" })).toBeVisible();
  await expect(page.locator(".map-page-header")).toHaveCSS("background-image", /fundo-inicio\.png/);
  await expect(page.getByRole("button", { name: /Buraco na Rua da Penha/ })).toBeVisible();
  await page.goto("/registrar");
  await expect(page).toHaveURL(/modo=cadastro/);
  await expect(page.locator(".account-page")).toHaveCSS("background-image", /fundo-cadastro\.png/);
  await expect(page.getByText("Demonstração local.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Entrar como equipe|Entrar como cidadão/ })).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Ativar tema claro" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("link", { name: "Voltar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Entrar", exact: true })).toBeVisible();
  await expect(page.locator(".account-page")).toHaveCSS("background-image", /fundo-login\.png/);
  await page.goto("/mapa");
  await page.getByRole("link", { name: "Cadastre-se para registrar" }).click();
  await signup(page);
  await expect(page.getByRole("heading", { name: "Registrar ocorrência" })).toBeVisible();
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "PÂNICO URBANO", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".hero-image")).toHaveCSS("background-image", /fundo-inicio\.png/);
  await page.screenshot({
    path: info.outputPath("inicio.png"),
    fullPage: true,
  });
  await page.goto("/registrar");
  await page.getByRole("button", { name: "Revisar ocorrência" }).click();
  await expect(page.getByText("Selecione uma categoria.")).toBeVisible();
  await fill(page);
  await expect(page.getByTestId("point-address")).toHaveText("Rua Quinze de Novembro, Sorocaba, São Paulo");
  await page.getByRole("button", { name: "Usar sugestão", exact: true }).click();
  await expect(page.getByLabel("Bairro ou ponto", { exact: false })).toHaveValue(
    "Rua Quinze de Novembro, Sorocaba, São Paulo",
  );
  await page.getByRole("checkbox", { name: "Publicar sem mostrar meu nome" }).check();
  await page
    .getByLabel("Foto do problema")
    .setInputFiles("public/images/pothole.jpg");
  await page.screenshot({
    path: info.outputPath("registro.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Revisar ocorrência" }).click();
  await expect(page.getByTestId("review-address")).toHaveText("Rua Quinze de Novembro, Sorocaba, São Paulo");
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
  await expect(page.getByTestId("detail-address")).toHaveText("Rua Quinze de Novembro, Sorocaba, São Paulo");
  await expect(page.getByText("Não verificado", { exact: true })).toBeVisible();
  await expect(page.getByText("Enviado de forma anônima")).toBeVisible();
  await expect(page.getByText("Enviado por Marina Silva", { exact: false })).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("detail-address")).toHaveText("Rua Quinze de Novembro, Sorocaba, São Paulo");
  await expect(
    page.getByRole("link", { name: "Abrir no Google Maps" }),
  ).toHaveAttribute("href", /query=-23/);
  await login(page, "revisor");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/mapa$/);
  await page.goto(detail);
  await expect(page.getByText("Enviado por Marina Silva", { exact: false })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Salvar atualização" })).toHaveCount(0);
  await page.getByRole("combobox", { name: "A ocorrência existe?" }).selectOption("true");
  await page.getByRole("button", { name: "Salvar revisão" }).click();
  await expect(page.getByText("Existência confirmada", { exact: true })).toBeVisible();
  await login(page, "equipe");
  await page.goto(detail);
  await expect(page.getByText("Enviado por Marina Silva", { exact: false })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Moderação", exact: true })).toHaveValue("Publicada");
  await page.getByRole("checkbox", { name: "Marcar como verificado" }).check();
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
  await page.getByRole("button", { name: /^Publicada/ }).click();
  await page.getByRole("combobox", { name: "Filtrar verificação" }).selectOption("verified");
  await expect(page.getByRole("row", { name: /Buraco de teste no Centro/ })).toBeVisible();
  await page.screenshot({
    path: info.outputPath("admin.png"),
    fullPage: true,
  });
  await login(page);
  await page.goto("/minhas");
  const report = page.getByRole("link", { name: /Buraco de teste no Centro/ });
  await expect(report).toContainText("Em andamento");
  await report.click();
  await expect(page.getByRole("link", { name: "Voltar para Minhas ocorrências" })).toBeVisible();
  await expect(page.getByText("Verificado", { exact: true })).toBeVisible();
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
  await login(page);
  await page.goto("/registrar");
  await page.getByRole("button", { name: "Usar minha localização" }).click();
  await expect(page.getByRole("status")).toContainText(
    "O navegador não autorizou a localização",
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
  await expect(page.getByTestId("review-address")).toContainText(/Centro|Sorocaba/);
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
  await login(page);
  await page.goto("/registrar");
  await page.getByRole("button", { name: "Usar minha localização" }).click();
  await expect(page.getByRole("status")).toContainText("20 m");
  await expect(page.getByText("Nenhum ponto confirmado.")).toBeVisible();
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "Marcar centro do mapa" }).click();
  const point = await page.evaluate(() => JSON.parse(localStorage.getItem("pu-draft-v1")).point);
  expect(Math.abs(point[0] + 23.51)).toBeLessThan(0.001);
  await expect(page.getByTestId("point-address")).toContainText("Sorocaba");
});


test("captura da câmera entra na prévia do relato", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async () => {
          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d");
          const draw = () => context.fillRect(0, 0, canvas.width, canvas.height);
          draw();
          window.setInterval(draw, 100);
          return canvas.captureStream(10);
        },
      },
    });
  });
  await login(page);
  await page.goto("/registrar");

  await page.getByRole("button", { name: "Tirar foto", exact: true }).click();
  await page.getByRole("button", { name: "Capturar foto" }).click();

  await expect(page.getByAltText("Prévia da foto escolhida")).toBeVisible();
  await expect(page.getByText("Publicar sem mostrar meu nome")).toBeVisible();
});

test("captura nativa fica disponível sem getUserMedia", async ({ page }) => {
  await login(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", { value: undefined });
    Object.defineProperty(crypto, "randomUUID", { value: undefined });
  });
  await page.goto("/registrar");

  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Tirar foto", exact: true }).click(),
  ]);
  expect(await chooser.element().getAttribute("capture")).toBe("environment");
  await chooser.setFiles("public/images/pothole.jpg");

  await expect(page.getByAltText("Prévia da foto escolhida")).toBeVisible();
});

test("ponto no mapa vira referência sem GPS e sem consulta de rua", async ({ page }) => {
  await page.route("https://photon.komoot.io/reverse?*", (route) => route.abort());
  await login(page);
  await page.goto("/registrar");
  await page.getByRole("button", { name: "Marcar centro do mapa" }).click();

  const point = page.getByTestId("point-address");
  await expect(point).toContainText(/Sorocaba, SP \(-23\.\d+, -47\.\d+\)/);
  await expect(point).toContainText("Rua indisponível");
  await page.getByRole("button", { name: "Usar ponto como referência" }).click();
  await expect(page.getByLabel(/bairro ou ponto/i)).toHaveValue(/^Sorocaba, SP \(/);
});
