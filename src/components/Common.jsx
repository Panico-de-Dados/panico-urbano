import { Link } from "react-router-dom";
import {
  MapPin,
  Clock,
  TriangleAlert,
  Check,
  LoaderCircle,
  ImageOff,
  ArrowRight,
} from "lucide-react";
import { date, fieldConfirmation, metrics, statusClass } from "../domain";
export function Badge({ value }) {
  return (
    <span className={"badge " + statusClass(value)}>
      {value === "Resolvido" && <Check size={12} />} {value}
    </span>
  );
}
export function Empty({
  title = "Nenhuma ocorrência encontrada",
  text = "Experimente alterar os filtros para ver outros resultados.",
}) {
  return (
    <div className="empty">
      <MapPin size={32} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
export function Loading() {
  return (
    <div className="empty" role="status">
      <LoaderCircle className="spin" />
      Carregando…
    </div>
  );
}
export function ErrorMessage({ error }) {
  return error ? (
    <div className="error-message" role="alert">
      {error.message || error}
    </div>
  ) : null;
}
export function Photo({ report, className = "" }) {
  return report.photo ? (
    <div className={"photo " + className}>
      <img
        src={report.photo}
        alt={"Registro de " + report.title}
        loading="lazy"
      />
      {report.illustrative && <span>Foto ilustrativa</span>}
    </div>
  ) : (
    <div className={"no-photo " + className}>
      <ImageOff size={30} />
      <span>Sem foto</span>
    </div>
  );
}
function relativeDate(value) {
  const hours = (Date.now() - new Date(value).getTime()) / 3600000;
  if (hours < 1) return "Há menos de 1 hora";
  const formatter = new Intl.RelativeTimeFormat("pt-BR");
  return hours < 24
    ? formatter.format(-Math.floor(hours), "hour")
    : formatter.format(-Math.floor(hours / 24), "day");
}
export function ReportCard({
  report: r,
  compact = false,
  onClick,
  selected,
  recent = false,
  owned = false,
}) {
  if (compact)
    return (
      <button
        className={"list-card " + (selected ? "selected" : "")}
        onClick={onClick}
        type="button"
        aria-pressed={Boolean(selected)}
      >
        <Photo report={r} />
        <div>
          <span className="category">{r.category}</span>
          <h3>{r.title}</h3>
          <p>
            <MapPin size={13} />
            {r.neighborhood}
          </p>
          <p>
            <Clock size={12} />
            {relativeDate(r.created_at)}
          </p>
          <Badge value={r.status} />
          <Badge value={r.verified ? "Verificado" : "Não verificado"} />
          {r.field_confirmation != null && <Badge value={fieldConfirmation(r.field_confirmation)} />}
        </div>
      </button>
    );
  return (
    <Link className="report-card" to={"/ocorrencias/" + r.id} state={owned ? { fromMine: true } : undefined}>
      <Photo report={r} />
      <div className="card-body">
        <span className="category">
          <MapPin size={13} />
          {r.category}
        </span>
        {!recent && <h3>{r.title}</h3>}
        {owned && <p>{r.protocol}</p>}
        <p className="card-address">
          <MapPin size={13} />
          {r.neighborhood}
        </p>
        <div className="card-bottom">
          <span>
            <Clock size={12} />
            {recent
              ? relativeDate(r.created_at)
              : date(r.created_at).split(",")[0]}
          </span>
          <Badge value={r.status} />
        </div>
        <Badge value={r.verified ? "Verificado" : "Não verificado"} />
        {owned && (
          <span className="text-link">
            Acompanhar <ArrowRight size={14} />
          </span>
        )}
      </div>
    </Link>
  );
}
export function Stats({ rows, loading, variant = "hero" }) {
  const m = metrics(rows);
  return (
    <div className={"stats " + variant + "-stats"} aria-busy={loading}>
      {[
        [TriangleAlert, m.total, "Problemas registrados", "red"],
        [Check, m.resolved, "Resolvidos", "green"],
        [Clock, m.analysis, "Em análise", "yellow"],
      ].map(([Icon, n, label, color]) => (
        <div className="stat" key={label}>
          <span className={"stat-icon " + color}>
            <Icon size={23} />
          </span>
          <div>
            <strong>{loading ? "—" : n.toLocaleString("pt-BR")}</strong>
            <span>{label}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
export function PageHeading({ title, text, children }) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        {text && <p>{text}</p>}
      </div>
      {children}
    </div>
  );
}
