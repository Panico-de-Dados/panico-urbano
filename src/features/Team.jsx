import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useApp } from "../App";
import { Empty, ErrorMessage, Loading, PageHeading } from "../components/Common";
import { repository } from "../data/repository";

const roles = { admin: "Administrador", reviewer: "Revisor" };

export default function Team() {
  const { user } = useApp();
  return user?.role === "owner" ? <TeamMembers /> : <Navigate to="/mapa" replace />;
}

function TeamMembers() {
  const [members, setMembers] = useState(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("reviewer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    repository.teamMembers()
      .then((rows) => { if (active) setMembers(rows); })
      .catch((failure) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, []);

  async function save(targetEmail, targetRole) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await repository.setTeamRole(targetEmail, targetRole);
      setMembers(await repository.teamMembers());
      setMessage(targetRole === "citizen" ? "Acesso removido." : "Acesso atualizado.");
      if (targetRole !== "citizen") setEmail("");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <PageHeading title="Gerenciar equipe" text="Conceda acesso a pessoas com conta confirmada." />
      <form className="panel moderation-form" onSubmit={(event) => {
        event.preventDefault();
        void save(email.trim(), role);
      }}>
        <h2>Adicionar ou alterar acesso</h2>
        <label>
          E-mail da conta
          <input type="email" autoComplete="off" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label>
          Permissão
          <select value={role} onChange={(event) => setRole(event.target.value)}>
            <option value="reviewer">Revisor</option>
            <option value="admin">Administrador</option>
          </select>
        </label>
        <p className="muted">Revisores registram se a ocorrência existe. Administradores também podem moderar, publicar e atualizar o andamento.</p>
        <button type="submit" className="btn primary" disabled={busy}>Salvar acesso</button>
      </form>
      <ErrorMessage error={error} />
      {message && <p className="success-message" role="status">{message}</p>}
      <section className="panel">
        <h2>Pessoas com acesso</h2>
        {members === null ? (error ? null : <Loading />) : members.length ? (
          <div className="table-scroll">
            <table>
              <thead><tr><th>Pessoa</th><th>Permissão</th><th>Ação</th></tr></thead>
              <tbody>
                {members.map((member) => (
                  <tr key={member.id}>
                    <td>{member.name}<small>{member.email}</small></td>
                    <td>{roles[member.role]}</td>
                    <td>
                      <button type="button" className="btn secondary small" disabled={busy}
                        aria-label={"Remover acesso de " + member.name}
                        onClick={() => void save(member.email, "citizen")}>
                        Remover acesso
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty title="Nenhum acesso concedido" text="A equipe que você adicionar aparecerá aqui." />}
      </section>
    </div>
  );
}
