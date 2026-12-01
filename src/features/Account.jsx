import { useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { LogIn, ShieldCheck, UserRound, LockKeyhole } from "lucide-react";
import { repository, DEMO } from "../data/repository";
import { useApp } from "../App";
import { ErrorMessage } from "../components/Common";
export default function Account() {
  const [params] = useSearchParams(),
    navigate = useNavigate();
  const { setUser } = useApp();
  const mode =
    { cadastro: "signup", recuperar: "recover", senha: "password" }[
      params.get("modo")
    ] || "login";
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const requested = params.get("retorno");
  const back =
    requested?.startsWith("/") && !requested.startsWith("//")
      ? requested
      : "/minhas";
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await repository.auth(mode, { email, password, name });
      if (result.user) {
        setUser(result.user);
        navigate(back);
      } else setMessage(result.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function demo(role) {
    setBusy(true);
    try {
      const u = await repository.demoLogin(role);
      setUser(u);
      navigate(role === "admin" ? "/admin" : back);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="account-page">
      <div className="account-intro">
        <span className="eyebrow">SUA CIDADE. SUA PARTICIPAÇÃO.</span>
        <h1>
          Vamos fazer
          <br />a diferença<span> juntos.</span>
        </h1>
        <p>Um relato pode ser o primeiro passo para uma cidade melhor.</p>
        <div>
          <ShieldCheck />
          Seus relatos, organizados e acompanhados em um só lugar.
        </div>
      </div>
      <section className="account-card">
        <div className="account-icon">
          <LockKeyhole />
        </div>
        <h2>
          {
            {
              login: "Que bom ter você aqui.",
              signup: "Faça parte da mudança.",
              recover: "Recupere seu acesso.",
              password: "Escolha uma nova senha.",
            }[mode]
          }
        </h2>
        <p>
          {
            {
              login: "Entre para registrar e acompanhar suas ocorrências.",
              signup: "Crie sua conta de cidadão para participar.",
              recover: "Enviaremos um link para o seu e-mail.",
              password: "Use uma senha com pelo menos 8 caracteres.",
            }[mode]
          }
        </p>
        <form onSubmit={submit}>
          <ErrorMessage error={error} />
          {message && (
            <div className="success-message" role="status">
              {message}
            </div>
          )}
          {mode === "signup" && (
            <label>
              Nome
              <input
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
          {mode !== "password" && (
            <label>
              E-mail
              <input
                required
                type="email"
                autoComplete="email"
                placeholder="voce@exemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          )}
          {!["recover"].includes(mode) && (
            <label>
              Senha
              <input
                required
                type="password"
                minLength={8}
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                placeholder="Pelo menos 8 caracteres"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          {mode === "login" && (
            <Link className="text-link" to="/conta?modo=recuperar">
              Esqueci minha senha
            </Link>
          )}
          <button disabled={busy} className="btn primary full" type="submit">
            <LogIn size={18} />
            {busy
              ? "Aguarde…"
              : {
                  login: "Entrar",
                  signup: "Criar conta",
                  recover: "Enviar link de recuperação",
                  password: "Salvar nova senha",
                }[mode]}
          </button>
        </form>
        <p className="account-switch">
          {mode === "login" ? (
            <>
              Ainda não tem conta?{" "}
              <Link
                to={"/conta?modo=cadastro&retorno=" + encodeURIComponent(back)}
              >
                Cadastre-se
              </Link>
            </>
          ) : (
            <Link to={"/conta?retorno=" + encodeURIComponent(back)}>
              Voltar para entrar
            </Link>
          )}
        </p>
        {DEMO && (
          <div className="demo-access">
            <span>EXPERIMENTE A DEMONSTRAÇÃO</span>
            <p>
              Dados fictícios, salvos apenas neste navegador. Nenhum e-mail ·
              enviado.
            </p>
            <button
              className="btn secondary full"
              disabled={busy}
              onClick={() => demo("citizen")}
            >
              <UserRound size={17} />
              Entrar como cidadão
            </button>
            <button
              className="btn secondary full"
              disabled={busy}
              onClick={() => demo("admin")}
            >
              <ShieldCheck size={17} />
              Entrar como equipe
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
