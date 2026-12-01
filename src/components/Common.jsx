import { Link } from "react-router-dom";
import {
  MapPin,
  Clock,
  TriangleAlert,
  Check,
  LoaderCircle,
  Activity,
  ImageOff,
} from "lucide-react";
import { date, metrics, statusClass } from "../domain";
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
export function ReportCard({ report: r, compact = false, onClick, selected }) {
  if (compact)
    return (
      <button
        className={"list-card " + (selected ? "selected" : "")}
        onClick={onClick}
      >
        <Photo report={r} />
        <div>
          <span className="category">{r.category}</span>
          <h3>{r.title}</h3>
          <p>
            <MapPin size={13} />
            {r.neighborhood}
          </p>
          <Badge value={r.status} />
        </div>
      </button>
    );
  return (
    <Link className="report-card" to={"/ocorrencias/" + r.id}>
      <Photo report={r} />
      <div className="card-body">
        <span className="category">
          <MapPin size={13} />
          {r.category}
        </span>
        <h3>{r.title}</h3>
        <p>{r.neighborhood}</p>
        <div className="card-bottom">
          <span>
            <Clock size={12} />
            {date(r.created_at).split(",")[0]}
          </span>
          <Badge value={r.status} />
        </div>
      </div>
    </Link>
  );
}
export function Stats({ rows, dark = false }) {
  const m = metrics(rows);
  return (
    <div className={"stats " + (dark ? "dark" : "")}>
      {[
        [TriangleAlert, m.total, "Ocorrências publicadas", "red"],
        [Clock, m.analysis, "Em análise", "yellow"],
        [Activity, m.progress, "Em andamento", "blue"],
        [Check, m.resolved, "Resolvidas", "green"],
      ].map(([Icon, n, label, color]) => (
        <div className="stat" key={label}>
          <span className={"stat-icon " + color}>
            <Icon size={23} />
          </span>
          <div>
            <strong>{n.toString().padStart(2, "0")}</strong>
            <span>{label}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
export function PageHeading({ eyebrow, title, text, children }) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow || "PÂNICO URBANO"}</span>
        <h1>{title}</h1>
        {text && <p>{text}</p>}
      </div>
      {children}
    </div>
  );
}
