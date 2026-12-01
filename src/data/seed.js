export const demoCitizen = {
  id: "demo-citizen",
  name: "Marina Silva",
  role: "citizen",
  email: "marina@exemplo.test",
};
export const demoAdmin = {
  id: "demo-admin",
  name: "Equipe Pânico de Dados",
  role: "admin",
  email: "equipe@exemplo.test",
};
const entries = [
  [
    "Buraco na via",
    "Buraco na Rua da Penha",
    "Centro",
    "Em análise",
    -23.5007,
    -47.4581,
    "pothole",
  ],
  [
    "Iluminação pública",
    "Poste apagado na praça",
    "Santa Rosália",
    "Registrado",
    -23.4851,
    -47.4475,
    "light",
  ],
  [
    "Descarte irregular",
    "Lixo na calçada",
    "Jardim São Carlos",
    "Resolvido",
    -23.5205,
    -47.4725,
    "waste",
  ],
  [
    "Vazamento",
    "Vazamento próximo · calçada",
    "Além Ponte",
    "Em andamento",
    -23.5078,
    -47.4351,
    "water",
  ],
  [
    "Buraco na via",
    "Asfalto danificado na esquina",
    "Vila Hortência",
    "Em análise",
    -23.5118,
    -47.4411,
    "pothole",
  ],
  [
    "Iluminação pública",
    "Iluminação da passarela",
    "Campolim",
    "Resolvido",
    -23.5284,
    -47.4633,
    "light",
  ],
  [
    "Descarte irregular",
    "Entulho em terreno",
    "Éden",
    "Registrado",
    -23.4471,
    -47.4065,
    "waste",
  ],
  [
    "Vazamento",
    "Água acumulada na rua",
    "Vila Carvalho",
    "Em andamento",
    -23.4893,
    -47.4674,
    "water",
  ],
];
export function seedReports() {
  return entries.map((e, i) => ({
    id: "demo-" + (i + 1),
    protocol: "PU-2026-" + String(i + 1).padStart(5, "0"),
    category: e[0],
    title: e[1],
    neighborhood: e[2],
    status: e[3],
    point: [e[4], e[5]],
    photo: "/images/" + e[6] + ".jpg",
    illustrative: true,
    description:
      "Relato fictício para demonstração do TCC. O problema foi observado próximo · via e precisa ser avaliado pela equipe do projeto.",
    moderation: i === 6 ? "Pendente" : "Publicada",
    owner_id: demoCitizen.id,
    created_at: new Date(Date.UTC(2026, 10, 30, 16 - i)).toISOString(),
    history: [
      {
        id: "h" + i,
        status: "Registrado",
        created_at: "2026-11-29T12:00:00.000Z",
        actor: "Cidadão",
        note: "Relato recebido pela plataforma.",
      },
      ...(e[3] !== "Registrado"
        ? [
            {
              id: "hu" + i,
              status: e[3],
              created_at: "2026-11-30T12:00:00.000Z",
              actor: "Equipe do projeto",
              note:
                e[3] === "Resolvido"
                  ? "Conclusão registrada pela equipe para demonstração."
                  : "A equipe atualizou o acompanhamento deste relato.",
            },
          ]
        : []),
    ],
  }));
}
