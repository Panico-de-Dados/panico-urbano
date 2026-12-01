import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Megaphone,
  MapPin,
  Search,
  Plus,
  ShieldCheck,
  MousePointer2,
  ClipboardCheck,
  HeartHandshake,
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
import { categories, statuses, filterReports } from "../domain";
export function Home() {
  const { rows, loading, error } = useReports();
  return (
    <>
      <section className="hero">
        <div className="hero-image" />
        <div className="hero-copy">
          <span className="hero-kicker">
            <span /> JUNTOS POR UMA CIDADE MELHOR
          </span>
          <h1>
            PÂNICO <em>URBANO</em>
          </h1>
          <h2>
            Se a cidade está em caos,
            <br />a <span>tecnologia</span> entra em ação.
          </h2>
          <p>
            Um olhar atento transforma a cidade.
            <br />
            Registre, acompanhe e faça parte da mudança.
          </p>
          <Link to="/registrar" className="btn primary hero-cta">
            <Megaphone size={20} />
            Registrar ocorrência
          </Link>
        </div>
        <span className="image-caption">
          Paisagem urbana ilustrativa · São Paulo, SP
        </span>
        <div className="hero-bottom">
          <span>
            <MapPin size={15} />
            Uma iniciativa para Sorocaba
          </span>
          <span>CONEXÃO QUE TRANSFORMA</span>
        </div>
      </section>
      <div className="home-content">
        <Stats rows={rows} />
        <ErrorMessage error={error} />
        <div className="home-grid">
          <section>
            <div className="section-title">
              <h2>Problemas recentes</h2>
              <Link className="text-link" to="/mapa">
                Ver todas
              </Link>
            </div>
            <p className="section-description">
              O que está acontecendo na nossa cidade.
            </p>
            {loading ? (
              <Loading />
            ) : rows.length ? (
              <div className="cards-grid">
                {rows.slice(0, 4).map((r) => (
                  <ReportCard key={r.id} report={r} />
                ))}
              </div>
            ) : (
              <Empty />
            )}
          </section>
          <section className="home-map">
            <div className="section-title">
              <h2>No mapa da cidade</h2>
              <Link className="text-link" to="/mapa">
                Explorar mapa
              </Link>
            </div>
            <p className="section-description">
              Cada ponto é uma oportunidade de mudança.
            </p>
            <div className="map-panel">
              <UrbanMap rows={rows} height={316} />
              <div className="map-legend">
                <span>
                  <i className="red-dot" />
                  Registrado
                </span>
                <span>
                  <i className="yellow-dot" />
                  Em análise
                </span>
                <span>
                  <i className="blue-dot" />
                  Em andamento
                </span>
                <span>
                  <i className="green-dot" />
                  Resolvido
                </span>
              </div>
            </div>
          </section>
        </div>
        <section className="how-section">
          <div>
            <span className="eyebrow">
              PEQUENAS ATITUDES. GRANDES MUDANÇAS.
            </span>
            <h2>Sua voz faz a diferença.</h2>
            <p>Do registro ao acompanhamento, tudo em um só lugar.</p>
          </div>
          <div className="how-item">
            <span>
              <MousePointer2 />
            </span>
            <div>
              <h3>Registre</h3>
              <p>
                Conte o que aconteceu
                <br />e marque o local.
              </p>
            </div>
          </div>
          <div className="how-item">
            <span>
              <ClipboardCheck />
            </span>
            <div>
              <h3>Acompanhe</h3>
              <p>
                Veja a análise e as
                <br />
                atualizações da equipe.
              </p>
            </div>
          </div>
          <div className="how-item">
            <span>
              <HeartHandshake />
            </span>
            <div>
              <h3>Transforme</h3>
              <p>
                Ajude a dar visibilidade
                <br />
                aos problemas da cidade.
              </p>
            </div>
          </div>
        </section>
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
export function Filters({ filters, setFilters, admin = false }) {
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
          <input
            aria-label="Filtrar bairro"
            placeholder="Bairro"
            value={filters.neighborhood || ""}
            onChange={(e) => set("neighborhood", e.target.value)}
          />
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
export function MapPage() {
  const { rows, loading, error } = useReports();
  const [filters, setFilters] = useState({}),
    [selected, setSelected] = useState(null);
  const filtered = useMemo(() => filterReports(rows, filters), [rows, filters]);
  const active = filtered.find((r) => r.id === selected?.id);
  return (
    <div className="page">
      <PageHeading
        eyebrow="UM NOVO OLHAR PARA SOROCABA"
        title="Mapa de ocorrências"
        text="Explore os relatos e acompanhe o que acontece em cada bairro."
      >
        <Link className="btn primary" to="/registrar">
          <Plus size={18} />
          Registrar ocorrência
        </Link>
      </PageHeading>
      <Filters filters={filters} setFilters={setFilters} />
      <ErrorMessage error={error} />
      <div className="full-map-layout">
        <section className="map-list">
          <div className="list-summary">
            {filtered.length} ocorrências encontradas
          </div>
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
          {active && (
            <Link className="btn primary" to={"/ocorrencias/" + active.id}>
              Acompanhar {active.protocol}
            </Link>
          )}
        </section>
        <UrbanMap
          rows={filtered}
          selected={active}
          onSelect={setSelected}
          height={600}
        />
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
  const filtered = filterReports(rows, f);
  return (
    <div className="page">
      <PageHeading
        title="Minhas ocorrências"
        text="Cada relato tem uma história. Acompanhe a sua por aqui."
      >
        <Link className="btn primary" to="/registrar">
          <Plus size={18} />
          Novo relato
        </Link>
      </PageHeading>
      <Filters filters={f} setFilters={setF} />
      <ErrorMessage error={error} />
      {loading ? (
        <Loading />
      ) : filtered.length ? (
        <div className="own-grid">
          {filtered.map((r) => (
            <div key={r.id}>
              <ReportCard report={r} />
              <p className="moderation-label">
                Moderação: <strong>{r.moderation}</strong>
              </p>
            </div>
          ))}
        </div>
      ) : (
        <Empty
          title="Nenhum relato por aqui"
          text="Registre uma ocorrência ou ajuste os filtros para começar."
        />
      )}
    </div>
  );
}
const questions = [
  [
    "Como registrar um problema?",
    "Clique em Registrar ocorrência, preencha os dados e escolha o local no mapa. A foto é opcional. Revise tudo e entre na sua conta para enviar. Seu rascunho · preservado durante o login.",
  ],
  [
    "Preciso estar no local do problema?",
    "Não. A localização do dispositivo é apenas uma referência. Você pode tocar no mapa, arrastar o pino ou marcar o centro do mapa para indicar o local exato do problema.",
  ],
  [
    "Por que meu relato ainda não aparece no mapa?",
    "Todo relato passa por triagem. Apenas os relatos publicados pela equipe aparecem no mapa público. Pendentes e recusados continuam disponíveis em Minhas ocorrências.",
  ],
  [
    "Quem atualiza o andamento?",
    "A equipe do projeto Pânico de Dados registra as mudanças. A plataforma é um TCC e não está integrada ao atendimento municipal. Não h? promessa de execução de reparos pela Prefeitura.",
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
    "Relatos publicados mostram os dados do problema, a foto e o histórico público. E-mail, dados de conta, motivo de recusa e notas internas não são exibidos ao público. Evite incluir dados pessoais na descrição ou na foto.",
  ],
];
export function InfoPage({ faq = false }) {
  return (
    <div className="page info-page">
      <PageHeading
        eyebrow={faq ? "PODEMOS AJUDAR?" : "TECNOLOGIA COM PROPÓSITO"}
        title={
          faq ? "Perguntas frequentes" : "Uma cidade melhor começa com a gente."
        }
        text={
          faq
            ? "Tudo o que você precisa saber para participar."
            : "Somos o Pânico de Dados. E acreditamos no poder de conectar pessoas e problemas reais."
        }
      />
      {faq ? (
        <div className="faq-list">
          {questions.map(([q, a], i) => (
            <details key={q} open={i === 0}>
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
              Não h? integração com atendimento municipal, nem garantia de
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
