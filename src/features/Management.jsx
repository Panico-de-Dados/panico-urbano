import { useEffect, useState } from "react";
import { Link, Navigate, useParams, useLocation } from "react-router-dom";
import {
  MapPin,
  CalendarDays,
  ExternalLink,
  Check,
  ShieldCheck,
  ChevronLeft,
  Clock,
  TriangleAlert,
  ChartColumn,
  Circle,
  Info,
} from "lucide-react";
import { useApp, useReports } from "../App";
import { repository } from "../data/repository";
import {
  categories,
  canAdmin,
  canReview,
  fieldConfirmation,
  statuses,
  moderations,
  filterReports,
  date,
  metrics,
} from "../domain";
import {
  Badge,
  Photo,
  Loading,
  ErrorMessage,
  PageHeading,
  Empty,
} from "../components/Common";
import UrbanMap from "../components/Map";
import { Filters } from "./Public";
export function Detail() {
  const fromMine = useLocation().state?.fromMine;
  const { id } = useParams(),
    { user, revision } = useApp();
  const [r, setR] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [statusChanged, setStatusChanged] = useState(false);
  const ownsReport = Boolean(user && r?.owner_id === user.id && r.id === id);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    setStatusChanged(false);
    repository
      .detail(id, user)
      .then((r) => alive && setR(r))
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [id, user, revision]);
  useEffect(() => {
    if (!ownsReport || loading || error) return;
    let active = true;
    let refreshing = false;
    let lastStatus = r.status;
    async function refreshTracking() {
      if (!active || refreshing || document.hidden) return;
      refreshing = true;
      try {
        const next = await repository.detail(id, user);
        if (!active) return;
        if (next.status !== lastStatus) setStatusChanged(true);
        lastStatus = next.status;
        setR(next);
      } catch {
        // Preserve the last confirmed state and retry on the next interval.
      } finally {
        refreshing = false;
      }
    }
    const timer = window.setInterval(refreshTracking, 30_000);
    document.addEventListener("visibilitychange", refreshTracking);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshTracking);
    };
  }, [id, user, revision, ownsReport, loading, error]);
  if (loading) return <Loading />;
  if (error)
    return (
      <div className="page">
        <ErrorMessage error={error} />
        <Link to="/mapa" className="btn secondary">
          Voltar ao mapa
        </Link>
      </div>
    );
  const reviewStatus = fieldConfirmation(r.field_confirmation);
  const backPath = fromMine ? "/minhas" : canAdmin(user) ? "/admin" : canReview(user) ? "/revisao" : "/mapa";
  const backLabel = { "/minhas": "Minhas ocorrências", "/admin": "a triagem", "/revisao": "as revisões", "/mapa": "o mapa" }[backPath];
  return (
    <div className="page detail-page">
      <Link
        className="back-link"
        to={backPath}
      >
        <ChevronLeft size={17} />
        Voltar para {backLabel}
      </Link>
      <PageHeading title="Acompanhamento da ocorrência" />
      <div className="detail-layout">
        <div>
          <section className="panel report-detail">
            <div className="tracking-summary">
              <Photo report={r} />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge">{r.protocol}</span>
                  <Badge value={r.status} />
                  <Badge value={r.verified ? "Verificado" : "Não verificado"} />
                  {reviewStatus && <Badge value={reviewStatus} />}
                </div>
                <h2>{r.title}</h2>
                <div className="detail-metadata">
                  <span>
                    <MapPin size={17} />
                    {r.neighborhood} · Sorocaba, SP
                  </span>
                  <span>
                    <CalendarDays size={17} />
                    Registrado em {date(r.created_at)}
                  </span>
                </div>
              </div>
            </div>
          </section>
          <Tracking report={r} statusChanged={ownsReport && statusChanged} />
          <section className="panel">
            <h2>Sobre o relato</h2>
            <p className="description">{r.description}</p>
            <div className="moderation-info">
              Moderação: <Badge value={r.moderation} />
            </div>
            {r.author_name ? (
              <p>Enviado por {r.author_name}{r.anonymous && " · publicação anônima"}</p>
            ) : r.anonymous ? <p>Enviado de forma anônima</p> : null}
            {r.rejection_reason && (
              <div className="error-message">
                <strong>Motivo da recusa</strong>
                <p>{r.rejection_reason}</p>
              </div>
            )}
          </section>
          <section className="panel timeline-panel">
            <h2>Histórico de atualizações</h2>
            <p className="muted">
              Atualizações registradas pela equipe do projeto.
            </p>
            <ol className="timeline">
              {r.history.map((h, i) => (
                <li key={h.id || i}>
                  <div
                    className={
                      "timeline-icon " +
                      (i === r.history.length - 1 ? "current" : "")
                    }
                  >
                    <Check size={15} />
                  </div>
                  <div>
                    <div className="timeline-heading">
                      <strong>{h.status}</strong>
                      <time>{date(h.created_at)}</time>
                    </div>
                    <p>{h.note}</p>
                    <small>{h.actor}</small>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <aside>
          <section className="panel">
            <h2>
              <MapPin size={19} />
              Local da ocorrência
            </h2>
            <UrbanMap point={r.point} height={300} />
            <p className="coordinates" data-testid="detail-address">
              {r.neighborhood}
            </p>
            <a
              className="btn secondary full"
              href={
                "https://www.google.com/maps/search/?api=1&query=" +
                r.point.join(",")
              }
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink size={16} />
              Abrir no Google Maps
            </a>
          </section>
          <div className="info-box">
            <ShieldCheck size={21} />
            <p>
              Acompanhamento acadêmico. As atualizações não representam
              atendimento da Prefeitura.
            </p>
          </div>
          {canReview(user) && <ReviewForm key={r.id} report={r} />}
          {canAdmin(user) && <ModerationForm report={r} />}
        </aside>
      </div>
    </div>
  );
}
const trackingMessages = {
  Registrado: "A ocorrência foi registrada.",
  "Em análise": "A equipe responsável está analisando a ocorrência.",
  "Em andamento": "A equipe registrou o início do acompanhamento.",
  Resolvido: "A equipe marcou a ocorrência como resolvida.",
};

function Tracking({ report, statusChanged }) {
  const active = statuses.indexOf(report.status);
  return (
    <>
      <ol className="tracking-steps" aria-label="Etapas da ocorrência">
        {statuses.map((status, index) => {
          const update = report.history.findLast(
            (entry) => entry.status === status,
          );
          const timestamp =
            index === 0 ? report.created_at : update?.created_at;
          const complete =
            index < active || (index === active && status === "Resolvido");
          return (
            <li
              key={status}
              className={
                complete ? "complete" : index === active ? "current" : ""
              }
              aria-current={index === active ? "step" : undefined}
            >
              <span className="step-icon">
                {complete ? (
                  <Check size={16} />
                ) : index === active ? (
                  <Clock size={16} />
                ) : (
                  <Circle size={12} />
                )}
              </span>
              <strong>{status}</strong>
              {timestamp && <time dateTime={timestamp}>{date(timestamp)}</time>}
            </li>
          );
        })}
      </ol>
      <div className="info-box tracking-message" role="status">
        <Info size={20} />
        <p>
          {statusChanged && <>Status atualizado para {report.status}. </>}
          {trackingMessages[report.status]}
        </p>
      </div>
    </>
  );
}
function ReviewForm({ report }) {
  const { user, refresh } = useApp();
  const initial = report.field_confirmation;
  const [answer, setAnswer] = useState(initial == null ? "" : String(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(event) {
    event.preventDefault();
    if (busy || !answer) return;
    setBusy(true);
    setError("");
    try {
      await repository.review(report.id, answer === "true", user);
      refresh();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="panel moderation-form" onSubmit={save}>
      <h2>Revisão da ocorrência</h2>
      <ErrorMessage error={error} />
      <label>
        A ocorrência existe?
        <select required value={answer} onChange={(event) => setAnswer(event.target.value)}>
          <option value="">Selecione o resultado</option>
          <option value="true">Sim, a ocorrência existe</option>
          <option value="false">Não, a ocorrência é inexistente</option>
        </select>
      </label>
      <button type="submit" className="btn primary full" disabled={busy || !answer}>
        {busy ? "Salvando…" : "Salvar revisão"}
      </button>
    </form>
  );
}
function ModerationForm({ report: r }) {
  const { user, refresh } = useApp();
  const [values, setValues] = useState({
      status: r.status,
      moderation: r.moderation,
      verified: Boolean(r.verified),
      note: "",
      rejection_reason: r.rejection_reason || "",
      internal_note: r.internal_note || "",
    }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false);
  const set = (key, v) => {
    setSaved(false);
    setValues((s) => ({ ...s, [key]: v }));
  };
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await repository.moderate(r.id, values, user);
      setSaved(true);
      refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="panel moderation-form" onSubmit={save}>
      <h2>
        <ShieldCheck size={20} />
        Área da equipe
      </h2>
      <ErrorMessage error={error} />
      {saved && (
        <p role="status" className="success-message">
          Atualização registrada.
        </p>
      )}
      <label>
        Moderação
        <select
          value={values.moderation}
          onChange={(e) => set("moderation", e.target.value)}
        >
          {moderations.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label>
        Andamento
        <select
          value={values.status}
          onChange={(e) => set("status", e.target.value)}
        >
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label className="account-check">
        <input type="checkbox" checked={values.verified}
          onChange={(event) => set("verified", event.target.checked)} />
        <span>Marcar como verificado</span>
      </label>
      {values.moderation === "Recusada" && (
        <label>
          Motivo da recusa (visível ao autor)
          <textarea
            required
            maxLength={2000}
            value={values.rejection_reason}
            onChange={(e) => set("rejection_reason", e.target.value)}
          />
        </label>
      )}
      <label>
        Nota pública (opcional)
        <textarea
          maxLength={2000}
          value={values.note}
          onChange={(e) => set("note", e.target.value)}
          placeholder="Conte o que mudou…"
        />
      </label>
      <label>
        Nota interna (apenas equipe)
        <textarea
          maxLength={2000}
          value={values.internal_note}
          onChange={(e) => set("internal_note", e.target.value)}
        />
      </label>
      <button className="btn primary full" disabled={busy}>
        {busy ? "Salvando…" : "Salvar atualização"}
      </button>
    </form>
  );
}
export function Admin({ reviewOnly = false }) {
  const { user } = useApp();
  if (reviewOnly ? !canReview(user) : !canAdmin(user)) {
    return <Navigate to="/mapa" replace />;
  }
  return <AdminContent reviewOnly={reviewOnly} />;
}
const chartColors = ["#dc101b", "#2563eb", "#d99a0a", "#087a56", "#9333ea"];
const month = new Intl.DateTimeFormat("pt-BR", {
  year: "numeric",
  month: "numeric",
  timeZone: "America/Sao_Paulo",
});

function Chart({ title, rows, field }) {
  const groups = new Map();
  for (const report of rows) {
    const label = report[field]?.trim();
    if (label) groups.set(label, (groups.get(label) || 0) + 1);
  }
  const ranked = [...groups].sort((a, b) => b[1] - a[1]);
  const total = ranked.reduce((sum, [, count]) => sum + count, 0);
  let start = 0;
  const segments = ranked.map(([label, count], index) => {
    const color = chartColors[index % chartColors.length];
    const share = (count / total) * 100;
    const stop = color + " " + start + "% " + (start + share) + "%";
    start += share;
    return { label, color, share, stop };
  });
  return (
    <section className="panel chart">
      <h2>{title}</h2>
      {!ranked.length ? (
        <p className="muted">Sem dados para os filtros atuais.</p>
      ) : field === "category" ? (
        <div className="category-chart">
          <div
            className="donut"
            aria-hidden="true"
            style={{
              background:
                "conic-gradient(" +
                segments.map(({ stop }) => stop).join(", ") +
                ")",
            }}
          />
          <ul aria-label="Percentual por categoria">
            {segments.map(({ label, color, share }) => (
              <li key={label}>
                <i style={{ backgroundColor: color }} aria-hidden="true" />
                <span>{label}</span>
                <strong>
                  {share.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%
                </strong>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className="region-bars" aria-label="Ocorrências por bairro">
          {ranked.slice(0, 5).map(([label, value]) => (
            <li key={label}>
              <div>
                <strong>{value}</strong>
                <i
                  aria-hidden="true"
                  style={{ height: (value / ranked[0][1]) * 78 + "%" }}
                />
              </div>
              <span>{label}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
function AdminContent({ reviewOnly }) {
  const { rows, loading, error } = useReports(reviewOnly ? "review" : "admin"),
    [f, setF] = useState({}),
    [sort, setSort] = useState("triage");
  const filtered = filterReports(rows, f).sort((a, b) => {
    const priority = Number(b.moderation === "Pendente") - Number(a.moderation === "Pendente");
    if (sort === "triage" && priority) return priority;
    return sort === "oldest"
      ? a.created_at.localeCompare(b.created_at)
      : b.created_at.localeCompare(a.created_at);
  }),
    m = metrics(rows);
  const currentMonth = month.format(new Date());
  const monthlyCount = rows.filter(
    (report) => month.format(new Date(report.created_at)) === currentMonth,
  ).length;
  return (
    <div className="page admin-page">
      <PageHeading
        eyebrow="EQUIPE PÂNICO DE DADOS"
        title={reviewOnly ? "Revisão de ocorrências" : "Painel administrativo"}
        text={reviewOnly ? "Selecione um relato para registrar se a ocorrência existe." : "Analise, publique e acompanhe as ocorrências."}
      />
      <ErrorMessage error={error} />
      <div className="admin-stats">
        {[
          [TriangleAlert, m.total, "Total de ocorrências", "#dc101b"],
          [Check, m.resolved, "Resolvidas", "#087a56"],
          [Clock, m.analysis, "Em análise", "#b87906"],
          [ChartColumn, monthlyCount, "Este mês", "#9333ea"],
        ].map(([Icon, n, title, color]) => (
          <div
            className="panel"
            key={title}
            style={{ "--metric-color": color }}
          >
            <Icon />
            <strong>
              {loading || error ? "—" : n.toLocaleString("pt-BR")}
            </strong>
            <span>{title}</span>
          </div>
        ))}
      </div>
      <div className="chart-grid">
        <Chart
          title="Problemas por categoria"
          rows={filtered}
          field="category"
        />
        <Chart
          title="Bairros com mais registros"
          rows={filtered}
          field="neighborhood"
        />
      </div>
      <div className="status-filters" role="group" aria-label="Filtro rápido de triagem">
        {["", ...moderations].map((moderation) => (
          <button type="button" key={moderation} className="btn secondary small"
            aria-pressed={(f.moderation || "") === moderation}
            onClick={() => setF((current) => ({ ...current, moderation }))}>
            {moderation || "Todas"}
            <span>{rows.filter((row) => !moderation || row.moderation === moderation).length}</span>
          </button>
        ))}
      </div>
      <Filters filters={f} setFilters={setF} admin />
      <section className="panel triage">
        <div className="section-title">
          <h2>{reviewOnly ? "Fila de revisão" : "Fila de triagem"}</h2>
          <span role="status">{filtered.length} de {rows.length} relatos</span>
          <select aria-label="Ordenar relatos" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="triage">Pendentes primeiro</option>
            <option value="newest">Mais recentes</option>
            <option value="oldest">Mais antigos</option>
          </select>
        </div>
        {loading ? (
          <Loading />
        ) : error ? null : filtered.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Ocorrência</th>
                  <th>Bairro / data</th>
                  <th>Moderação</th>
                  <th>Andamento</th>
                  <th>Verificação</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.title}</strong>
                      <small>
                        {r.protocol} · {r.category}
                      </small>
                      {r.author_name && <small>{r.author_name}{r.anonymous && " · Anônima"}</small>}
                    </td>
                    <td>
                      {r.neighborhood}
                      <small>{date(r.created_at)}</small>
                    </td>
                    <td>
                      <Badge value={r.moderation} />
                    </td>
                    <td>
                      <Badge value={r.status} />
                    </td>
                    <td>
                      <Badge value={r.verified ? "Verificado" : "Não verificado"} />
                      {r.field_confirmation != null && <Badge value={fieldConfirmation(r.field_confirmation)} />}
                    </td>
                    <td>
                      <Link
                        className="btn secondary small"
                        to={"/ocorrencias/" + r.id}
                      >
                        Analisar
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty />
        )}
      </section>
    </div>
  );
}
