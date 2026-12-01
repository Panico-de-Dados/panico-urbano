import { useEffect, useState } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import {
  MapPin,
  CalendarDays,
  ExternalLink,
  Check,
  ShieldCheck,
  ChevronLeft,
  Clock,
  ClipboardList,
} from "lucide-react";
import { useApp, useReports } from "../App";
import { repository } from "../data/repository";
import {
  categories,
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
  const { id } = useParams(),
    { user, revision } = useApp();
  const [r, setR] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    repository
      .detail(id, user)
      .then((r) => alive && setR(r))
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [id, user, revision]);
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
  return (
    <div className="page detail-page">
      <Link
        className="back-link"
        to={user?.role === "admin" ? "/admin" : "/mapa"}
      >
        <ChevronLeft size={17} />
        Voltar para {user?.role === "admin" ? "a triagem" : "o mapa"}
      </Link>
      <PageHeading eyebrow={r.protocol} title={r.title} text={r.category}>
        <Badge value={r.status} />
      </PageHeading>
      <div className="detail-layout">
        <div>
          <section className="panel report-detail">
            <Photo report={r} />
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
            <h2>Sobre o relato</h2>
            <p className="description">{r.description}</p>
            <div className="moderation-info">
              Moderação: <Badge value={r.moderation} />
            </div>
            {r.rejection_reason && (
              <div className="error-message">
                <strong>Motivo da recusa</strong>
                <p>{r.rejection_reason}</p>
              </div>
            )}
          </section>
          <section className="panel timeline-panel">
            <h2>Acompanhamento da ocorrência</h2>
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
            <p className="coordinates" data-testid="detail-coordinates">
              {r.point[0].toFixed(6)}, {r.point[1].toFixed(6)}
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
          {user?.role === "admin" && <ModerationForm report={r} />}
        </aside>
      </div>
    </div>
  );
}
function ModerationForm({ report: r }) {
  const { user, refresh } = useApp();
  const [values, setValues] = useState({
      status: r.status,
      moderation: r.moderation,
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
export function Admin() {
  const { user } = useApp();
  if (user?.role !== "admin")
    return (
      <div className="page">
        <Empty
          title="Área restrita · equipe"
          text="Entre com uma conta autorizada para acessar o painel."
        />
        <Link className="btn primary" to="/conta?retorno=/admin">
          Entrar
        </Link>
      </div>
    );
  return <AdminContent />;
}
function Chart({ title, rows, field }) {
  const groups = Object.entries(
    rows.reduce((a, r) => {
      const key = field === "created_at" ? r.created_at.slice(0, 10) : r[field];
      a[key] = (a[key] || 0) + 1;
      return a;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...groups.map((g) => g[1]));
  return (
    <section className="panel chart">
      <h2>{title}</h2>
      {groups.length ? (
        groups.map(([label, n], i) => (
          <div className="chart-row" key={label}>
            <div>
              <span>
                {field === "created_at"
                  ? label.split("-").reverse().join("/")
                  : label}
              </span>
              <strong>{n}</strong>
            </div>
            <div className="bar-track">
              <span
                style={{
                  width: (n / max) * 100 + "%",
                  background: [
                    "#e33235",
                    "#3774ee",
                    "#18a776",
                    "#e8ac27",
                    "#8c6ed9",
                  ][i % 5],
                }}
              />
            </div>
          </div>
        ))
      ) : (
        <p className="muted">Sem dados para os filtros atuais.</p>
      )}
    </section>
  );
}
function AdminContent() {
  const { rows, loading, error } = useReports("admin"),
    [f, setF] = useState({});
  const filtered = filterReports(rows, f),
    m = metrics(filtered),
    pending = filtered.filter((r) => r.moderation === "Pendente").length;
  return (
    <div className="page admin-page">
      <PageHeading
        eyebrow="EQUIPE PÂNICO DE DADOS"
        title="Painel administrativo"
        text="Cada relato merece atenção. Analise, publique e acompanhe."
      />
      <Filters filters={f} setFilters={setF} admin />
      <ErrorMessage error={error} />
      <div className="admin-stats">
        {[
          [ClipboardList, m.total, "Relatos filtrados"],
          [Clock, pending, "Aguardando triagem"],
          [MapPin, m.progress, "Em andamento"],
          [Check, m.resolved, "Resolvidos"],
        ].map(([Icon, n, title]) => (
          <div className="panel" key={title}>
            <Icon />
            <strong>{n}</strong>
            <span>{title}</span>
          </div>
        ))}
      </div>
      <div className="chart-grid">
        <Chart title="Por categoria" rows={filtered} field="category" />
        <Chart title="Por bairro" rows={filtered} field="neighborhood" />
        <Chart title="Registros por dia" rows={filtered} field="created_at" />
      </div>
      <section className="panel triage">
        <div className="section-title">
          <h2>Fila de triagem</h2>
          <span>{filtered.length} relatos</span>
        </div>
        {loading ? (
          <Loading />
        ) : filtered.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Ocorrência</th>
                  <th>Bairro / data</th>
                  <th>Moderação</th>
                  <th>Andamento</th>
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
