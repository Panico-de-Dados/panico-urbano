import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  Megaphone,
  Search,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { useApp, useReports } from "../App";
import {
  ReportCard,
  Stats,
  PageHeading,
  Loading,
  ErrorMessage,
  Empty,
} from "../components/Common";
import UrbanMap from "../components/Map";
import { categories, statuses, filterReports, statusClass } from "../domain";
export function Home() {
  const { rows, loading, error } = useReports();
  return (
    <>
      <section className="hero">
        <div className="hero-image" />
        <div className="hero-copy">
          <h1>
            PÂNICO <em>URBANO</em>
          </h1>
          <h2>
            Se a cidade está em caos,
            <br />a <span>tecnologia</span> entra em ação.
          </h2>
          <p>
            Registre problemas urbanos, acompanhe o andamento e ajude a
            construir uma cidade melhor para todos!
          </p>
          <Link to="/registrar" className="btn primary hero-cta">
            <Megaphone size={20} />
            Registrar ocorrência
            <ArrowRight size={17} />
          </Link>
        </div>
        <span className="image-caption">
          Sorocaba, SP ·{" "}
          <a href="https://commons.wikimedia.org/wiki/File:Sorocaba_view_flat1.jpg">
            Setheus
          </a>{" "}
          · Domínio público
        </span>
        <Stats rows={rows} loading={loading || Boolean(error)} />
      </section>
      <div className="home-content">
        <ErrorMessage error={error} />
        <div className="home-grid">
          <section>
            <div className="section-title">
              <h2>Problemas recentes</h2>
              <Link className="btn secondary small" to="/mapa">
                Ver todos <ArrowRight size={14} />
              </Link>
            </div>
            {loading ? (
              <Loading />
            ) : rows.length ? (
              <div className="cards-grid">
                {[...rows]
                  .sort((a, b) => b.created_at.localeCompare(a.created_at))
                  .slice(0, 4)
                  .map((r) => (
                    <ReportCard key={r.id} report={r} recent />
                  ))}
              </div>
            ) : (
              <Empty />
            )}
          </section>
          <section className="home-map">
            <div className="section-title">
              <h2>Mapa de ocorrências</h2>
              <Link className="btn secondary small" to="/mapa">
                Ver mapa completo <ArrowRight size={14} />
              </Link>
            </div>
            <div className="map-panel">
              <UrbanMap rows={rows} height={234} />
            </div>
          </section>
        </div>
        <div className="academic-note">
          <ShieldCheck size={17} />
          <p>
            Esta é uma iniciativa acadêmica. Os relatos são analisados pela
            equipe Pânico de Dados e não substituem os canais oficiais do
            município.
          </p>
        </div>
      </div>
    </>
  );
}
export function Filters({
  filters,
  setFilters,
  admin = false,
  withDates = admin,
}) {
  const set = (key, value) => setFilters((v) => ({ ...v, [key]: value }));
  return (
    <div className="filters">
      <label className="search-field">
        <Search size={18} />
        <input
          aria-label="Buscar ocorrências"
          placeholder="Buscar por título, bairro ou protocolo"
          value={filters.search || ""}
          onChange={(e) => set("search", e.target.value)}
        />
      </label>
      <select
        aria-label="Filtrar categoria"
        value={filters.category || ""}
        onChange={(e) => set("category", e.target.value)}
      >
        <option value="">Todas as categorias</option>
        {categories.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <select
        aria-label="Filtrar andamento"
        value={filters.status || ""}
        onChange={(e) => set("status", e.target.value)}
      >
        <option value="">Todos os andamentos</option>
        {statuses.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      {admin && (
        <>
          <select
            aria-label="Filtrar moderação"
            value={filters.moderation || ""}
            onChange={(e) => set("moderation", e.target.value)}
          >
            <option value="">Todas as moderações</option>
            {["Pendente", "Publicada", "Recusada"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Filtrar verificação"
            value={filters.verification || ""}
            onChange={(e) => set("verification", e.target.value)}
          >
            <option value="">Todas as verificações</option>
            <option value="verified">Verificado</option>
            <option value="unverified">Não verificado</option>
          </select>
          <input
            aria-label="Filtrar bairro"
            placeholder="Bairro"
            value={filters.neighborhood || ""}
            onChange={(e) => set("neighborhood", e.target.value)}
          />
        </>
      )}
      {withDates && (
        <>
          <label>
            De
            <input
              type="date"
              aria-label="Data inicial"
              value={filters.from || ""}
              onChange={(e) => set("from", e.target.value)}
            />
          </label>
          <label>
            Até
            <input
              type="date"
              aria-label="Data final"
              value={filters.to || ""}
              onChange={(e) => set("to", e.target.value)}
            />
          </label>
        </>
      )}
      <button className="btn secondary small" onClick={() => setFilters({})}>
        <SlidersHorizontal size={16} />
        Limpar filtros
      </button>
    </div>
  );
}
const statusLabels = {
  Registrado: "Abertos",
  "Em análise": "Em análise",
  "Em andamento": "Em andamento",
  Resolvido: "Resolvidos",
};

function StatusFilters({ filters, setFilters, rows, count = false }) {
  const totals = count ? filterReports(rows, { ...filters, status: "" }) : [];
  return (
    <div
      className="status-filters"
      role="group"
      aria-label="Filtro rápido por status"
    >
      {["", ...statuses].map((status) => {
        const total = status
          ? totals.filter((row) => row.status === status).length
          : totals.length;
        return (
          <button
            key={status}
            type="button"
            className="btn secondary small"
            aria-pressed={(filters.status || "") === status}
            onClick={() => setFilters((current) => ({ ...current, status }))}
          >
            {status ? statusLabels[status] : "Todas"}
            {count && <span>{total}</span>}
          </button>
        );
      })}
    </div>
  );
}

function distanceFrom(point, origin) {
  if (!point || !Number.isFinite(point[0]) || !Number.isFinite(point[1]))
    return Infinity;
  const radians = Math.PI / 180;
  const lat = ((point[0] - origin[0]) * radians) / 2;
  const lng = ((point[1] - origin[1]) * radians) / 2;
  return (
    Math.sin(lat) ** 2 +
    Math.cos(point[0] * radians) *
      Math.cos(origin[0] * radians) *
      Math.sin(lng) ** 2
  );
}

export function MapPage() {
  const { user } = useApp();
  const { rows, loading, error } = useReports();
  const [filters, setFilters] = useState({}),
    [selected, setSelected] = useState(null),
    [devicePoint, setDevicePoint] = useState(null);
  const filtered = useMemo(() => {
    const results = filterReports(rows, filters);
    return devicePoint
      ? results.sort(
          (a, b) =>
            distanceFrom(a.point, devicePoint) -
            distanceFrom(b.point, devicePoint),
        )
      : results;
  }, [rows, filters, devicePoint]);
  const active = filtered.find((r) => r.id === selected?.id);
  return (
    <div className="page">
      <PageHeading
        eyebrow="UM NOVO OLHAR PARA SOROCABA"
        title="Mapa de ocorrências"
        text="Explore os relatos e acompanhe o que acontece em cada bairro."
      >
        <Link className="btn primary" to={user ? "/registrar" : "/conta?modo=cadastro&retorno=/registrar"}>
          <Plus size={18} />
          {user ? "Registrar ocorrência" : "Cadastre-se para registrar"}
        </Link>
      </PageHeading>
      <StatusFilters filters={filters} setFilters={setFilters} rows={rows} />
      <Filters filters={filters} setFilters={setFilters} />
      <ErrorMessage error={error} />
      <div className="full-map-layout">
        <section className="map-list">
          <h2 className="list-summary">
            {devicePoint ? "Ocorrências próximas" : "Ocorrências no mapa"}
          </h2>
          <p className="muted map-result-count" aria-live="polite">
            {loading
              ? "Carregando ocorrências…"
              : filtered.length + " ocorrências encontradas"}
          </p>
          {loading ? (
            <Loading />
          ) : filtered.length ? (
            filtered.map((r) => (
              <ReportCard
                key={r.id}
                report={r}
                compact
                selected={active?.id === r.id}
                onClick={() => setSelected(r)}
              />
            ))
          ) : (
            <Empty />
          )}
          {active && user && (
            <Link className="btn primary" to={"/ocorrencias/" + active.id}>
              Acompanhar {active.protocol}
            </Link>
          )}
        </section>
        <section className="full-map-region" aria-label="Mapa e legenda">
          <UrbanMap
            locateEnabled
            detailsEnabled={Boolean(user)}
            onLocate={setDevicePoint}
            rows={filtered}
            selected={active}
            onSelect={setSelected}
            height={600}
          />
          <div className="map-page-legend" aria-label="Legenda do mapa">
            {statuses.map((status) => (
              <span key={status} className={"badge " + statusClass(status)}>
                {status}
              </span>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
export function MyReports() {
  const { user } = useApp();
  if (!user)
    return (
      <div className="page">
        <PageHeading
          title="Minhas ocorrências"
          text="Entre para acompanhar seus relatos, inclusive os que estão em triagem."
        />
        <Link className="btn primary" to="/conta?retorno=/minhas">
          Entrar na minha conta
        </Link>
      </div>
    );
  return <OwnList />;
}
function OwnList() {
  const { rows, loading, error } = useReports("mine");
  const [f, setF] = useState({});
  const { refresh } = useApp();
  const filtered = filterReports(rows, f);
  return (
    <div className="page">
      <PageHeading
        title="Minhas ocorrências"
        text="Consulte o protocolo, a situação e o histórico dos seus relatos."
      >
        <Link className="btn primary" to="/registrar">
          <Plus size={18} />
          Novo relato
        </Link>
      </PageHeading>
      <StatusFilters filters={f} setFilters={setF} rows={rows} count />
      <Filters filters={f} setFilters={setF} withDates />
      <div className="section-title">
        <span role="status">{loading || error ? "" : filtered.length + " de " + rows.length + " ocorrências"}</span>
        <button type="button" className="btn secondary small" onClick={refresh} disabled={loading}>
          Atualizar ocorrências
        </button>
      </div>
      <ErrorMessage error={error} />
      {loading ? (
        <Loading />
      ) : error ? null : filtered.length ? (
        <div className="own-grid">
          {filtered.map((r) => (
            <div key={r.id}>
              <ReportCard report={r} owned />
              <p className="moderation-label">
                Moderação: <strong>{r.moderation}</strong>
              </p>
            </div>
          ))}
        </div>
      ) : (
        <Empty
          title={rows.length ? "Nenhum relato corresponde aos filtros" : "Você ainda não registrou ocorrências"}
          text={rows.length ? "Altere os filtros para consultar outros relatos." : "Use Novo relato para registrar sua primeira ocorrência."}
        />
      )}
    </div>
  );
}
const questions = [
  [
    "O que é o Pânico Urbano?",
    "Uma plataforma colaborativa para registrar problemas urbanos e acompanhar o andamento de cada ocorrência.",
  ],
  [
    "Preciso criar uma conta?",
    "Qualquer pessoa pode consultar o mapa. Crie uma conta para registrar ocorrências e acompanhar seus relatos.",
  ],
  [
    "O que significam os status?",
    "Registrado indica que o relato foi recebido. Em análise indica revisão pela equipe. Em andamento indica que o caso segue em acompanhamento. Resolvido indica que a equipe encerrou o relato.",
  ],
  [
    "Como registrar um problema?",
    "Entre na sua conta, clique em Registrar ocorrência e marque o local no mapa. A foto é opcional. Revise o relato antes de enviar.",
  ],
  [
    "Preciso estar no local do problema?",
    "Não. A localização do dispositivo é apenas uma referência. Você pode tocar no mapa, arrastar o pino ou marcar o centro do mapa para indicar o local exato do problema.",
  ],
  [
    "Por que meu relato ainda não aparece no mapa?",
    "Relatos com foto aparecem no mapa como Não verificado. Relatos sem foto aguardam a triagem. Pendentes e recusados ficam disponíveis em Minhas ocorrências.",
  ],
  [
    "Quem atualiza o andamento?",
    "A equipe do projeto Pânico de Dados registra as mudanças. A plataforma é um TCC e não está integrada ao atendimento municipal. Não há promessa de execução de reparos pela Prefeitura.",
  ],
  [
    "Como acompanho minha ocorrência?",
    "Abra Minhas ocorrências ou o link do protocolo. O detalhe mostra o histórico com data, responsável e notas públicas da equipe.",
  ],
  [
    "O GPS não funcionou. E agora?",
    "Você pode registrar normalmente: mova o mapa e use Marcar centro do mapa ou clique no local desejado. A permissão de localização só é solicitada quando você toca em Usar minha localização.",
  ],
  [
    "Quais dados ficam públicos?",
    "Relatos publicados mostram os dados do problema, a foto e o histórico público. Ao escolher um relato anônimo, seu nome fica visível apenas à equipe administrativa. Evite incluir dados pessoais na descrição ou na foto.",
  ],
];
function ProjectGuide() {
  const { rows, loading, error } = useReports();
  return (
    <>
      <Stats rows={rows} loading={loading || Boolean(error)} variant="about" />
      <section className="panel project-guide">
        <h2>Como funciona</h2>
        <ol>
          <li>
            <strong>Registre</strong>
            <p>
              Informe o problema e marque o local. Se quiser, inclua uma foto.
            </p>
          </li>
          <li>
            <strong>Acompanhe</strong>
            <p>Consulte o status e o histórico em Minhas ocorrências.</p>
          </li>
          <li>
            <strong>Participe</strong>
            <p>
              Consulte o mapa e registre outros problemas urbanos que encontrar.
            </p>
          </li>
        </ol>
      </section>
    </>
  );
}

export function InfoPage({ faq = false }) {
  return (
    <div className="page info-page">
      <PageHeading
        eyebrow={faq ? "PODEMOS AJUDAR?" : "TECNOLOGIA COM PROPÓSITO"}
        title={faq ? "Perguntas frequentes" : "Sobre o projeto"}
        text={
          faq
            ? "Tudo o que você precisa saber para participar."
            : "Somos o Pânico de Dados. E acreditamos no poder de conectar pessoas e problemas reais."
        }
      />
      {faq ? (
        <div className="faq-list">
          {questions.map(([q, a], i) => (
            <details key={q} name="faq-pu" open={i === 0}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      ) : (
        <>
          <div className="about-banner">
            <Building2 size={70} />
            <div>
              <h2>Pânico Urbano</h2>
              <p>
                Se a cidade está em caos,
                <br />a tecnologia entra em ação.
              </p>
            </div>
          </div>
          <ProjectGuide />
          <section className="panel prose">
            <h2>Nosso propósito</h2>
            <p>
              Dar visibilidade aos problemas urbanos de Sorocaba e tornar o
              acompanhamento dos relatos mais claro e acessível. Um buraco na
              rua, uma lâmpada apagada ou um vazamento podem ser registrados com
              localização precisa e acompanhados por protocolo.
            </p>
            <h2>Quem está por trás</h2>
            <p>
              Este é o Trabalho de Conclusão de Curso do squad{" "}
              <strong>Pânico de Dados</strong>, do curso Técnico em
              Desenvolvimento de Sistemas da{" "}
              <strong>Escola SENAI Ricardo Gaspar Júnior</strong>, em Sorocaba ·
              SP.
            </p>
            <h2>O papel da equipe</h2>
            <p>
              A equipe analisa relatos, decide sobre sua publicação e registra o
              andamento. As atualizações representam ações do projeto acadêmico.
              Não há integração com atendimento municipal, nem garantia de
              reparo pelo poder público.
            </p>
            <h2>Participação responsável</h2>
            <p>
              Relate apenas o problema urbano, sem expor rostos, placas ou
              informações pessoais. Em situações urgentes, procure os canais
              oficiais responsáveis.
            </p>
            <Link className="btn primary" to="/registrar">
              Fazer parte da mudança
            </Link>
          </section>
        </>
      )}
    </div>
  );
}
export function NotFound() {
  return (
    <div className="page">
      <Empty
        title="Página não encontrada"
        text="Este endereço não existe. Volte para explorar a cidade."
      />
      <Link to="/" className="btn primary">
        Voltar ao início
      </Link>
    </div>
  );
}
