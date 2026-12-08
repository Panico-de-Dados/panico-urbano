import { useState } from "react";
import { Link, Navigate, useSearchParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  LogIn,
  ShieldCheck,
  UserRound,
  LockKeyhole,
  Eye,
  EyeOff,
  Mail,
  Phone,
} from "lucide-react";
import { repository, DEMO } from "../data/repository";
import { useApp } from "../App";
import { ErrorMessage } from "../components/Common";
const authMessages = {
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_confirmed:
    "O acesso desta conta ainda não foi liberado. Se você se cadastrou antes da mudança, use o link original ou solicite ajuda à equipe.",
  user_already_exists:
    "Já existe uma conta com esse e-mail. Entre ou recupere sua senha.",
  email_exists:
    "Já existe uma conta com esse e-mail. Entre ou recupere sua senha.",
  weak_password: "Use uma senha mais forte.",
  over_email_send_rate_limit:
    "Muitas solicitações de e-mail. Aguarde e tente novamente.",
  over_request_rate_limit: "Muitas tentativas. Aguarde e tente novamente.",
  otp_expired: "O link de recuperação expirou. Solicite um novo link.",
  session_not_found: "Sua sessão expirou. Entre ou solicite um novo link.",
};

function PasswordField({ label, value, onChange, login = false }) {
  const [visible, setVisible] = useState(false);
  return (
    <label>
      {label}
      <div className="auth-input">
        <LockKeyhole size={17} aria-hidden="true" />
        <input
          required
          type={visible ? "text" : "password"}
          minLength={login ? undefined : 8}
          autoComplete={login ? "current-password" : "new-password"}
          aria-label={label}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={(visible ? "Ocultar " : "Mostrar ") + label.toLowerCase()}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </label>
  );
}

function AccountTerms({ accepted, onChange }) {
  return (
    <div>
      <label className="account-check">
        <input
          type="checkbox"
          required
          checked={accepted}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>Li e aceito os Termos de Uso e a Política de Privacidade.</span>
      </label>
      <details className="account-terms">
        <summary>Termos de Uso e Política de Privacidade</summary>
        <p>
          Use a conta para registrar e acompanhar ocorrências urbanas. Envie
          apenas informações pertinentes ao relato e evite incluir dados
          pessoais de terceiros.
        </p>
        <p>
          Nome, e-mail e telefone opcional são usados para cadastro e
          identificação da conta. O acesso é autenticado pelo Supabase. Ao
          escolher o Google, a autenticação também passa por esse provedor.
          Ocorrências aprovadas pela equipe podem ser publicadas no mapa.
        </p>
      </details>
    </div>
  );
}
export default function Account() {
  const [params] = useSearchParams(),
    navigate = useNavigate();
  const { user, setUser } = useApp();
  const mode =
    { cadastro: "signup", recuperar: "recover", senha: "password" }[
      params.get("modo")
    ] || "login";
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [confirmation, setConfirmation] = useState(""),
    [phone, setPhone] = useState(""),
    [accepted, setAccepted] = useState(false),
    [remember, setRemember] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const requested = params.get("retorno");
  const back =
    requested?.startsWith("/") && !/^\/[\\/]/.test(requested)
      ? requested
      : "/minhas";
  const signup = mode === "signup";
  const login = mode === "login";
  const changingPassword = mode === "password";
  const returnQuery = encodeURIComponent(back);
  const googleMode = params.get("modo") === "google";
  const oauthError =
    params.get("error") ||
    new URLSearchParams(location.hash.slice(1)).get("error");
  if (googleMode && user && !oauthError) return <Navigate to={back} replace />;
  async function google() {
    if (busy) return;
    setError("");
    if (signup && !accepted) {
      setError("Aceite os termos para criar a conta com o Google.");
      return;
    }
    setBusy(true);
    try {
      await repository.googleAuth({ back, remember: signup || remember });
    } catch (err) {
      setError(authMessages[err.code] || err.message);
      setBusy(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setMessage("");
    const phoneInput = phone.trim();
    const phoneDigits = phoneInput.replace(/\D/g, "");
    if (signup && name.trim().length < 2) {
      setError("Informe seu nome completo.");
      return;
    }
    if (changingPassword && !DEMO && (!user || oauthError)) {
      setError("Abra um link válido de recuperação para alterar a senha.");
      return;
    }
    if ((signup || changingPassword) && password !== confirmation) {
      setError("As senhas precisam ser iguais.");
      return;
    }
    if (
      signup &&
      phoneInput &&
      (!/^\+?[\d ().-]+$/.test(phoneInput) ||
        phoneDigits.length < 10 ||
        phoneDigits.length > 15)
    ) {
      setError("Informe um telefone válido.");
      return;
    }
    setBusy(true);
    try {
      const result = await repository.auth(mode, {
        email: email.trim(),
        password,
        name: name.trim(),
        phone: signup ? phoneInput : "",
        acceptedTerms: signup && accepted,
        remember: !login || remember,
        back,
      });
      if (result.user) {
        setUser(result.user);
        navigate(back);
      } else setMessage(result.message);
    } catch (err) {
      setError(authMessages[err.code] || err.message);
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
        <img src="/brand.svg" width="72" height="84" alt="" />
        <h1>
          PÂNICO <span>URBANO</span>
        </h1>
      </div>
      <section className="account-card">
        <Link className="back-link" to={requested ? back : "/"}>
          <ArrowLeft size={16} /> Voltar
        </Link>
        <img
          className="account-mobile-mark"
          src="/brand.svg"
          alt="Pânico Urbano"
          width="34"
          height="40"
        />
        <h2>
          {
            {
              login: "Entrar",
              signup: "Criar conta",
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
          <ErrorMessage
            error={
              error ||
              (googleMode && oauthError
                ? "Não foi possível entrar com o Google. Tente novamente."
                : "")
            }
          />
          {message && (
            <div className="success-message" role="status">
              {message}
            </div>
          )}
          {mode === "signup" && (
            <label>
              Nome completo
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
              <div className="auth-input">
                <Mail size={17} aria-hidden="true" />
                <input
                  required
                  type="email"
                  autoComplete="email"
                  placeholder="voce@exemplo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </label>
          )}
          {signup && (
            <label>
              Telefone (opcional)
              <div className="auth-input">
                <Phone size={17} aria-hidden="true" />
                <input
                  type="tel"
                  autoComplete="tel"
                  maxLength={24}
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                />
              </div>
            </label>
          )}
          {mode !== "recover" && (
            <PasswordField
              key={mode}
              label="Senha"
              value={password}
              onChange={setPassword}
              login={login}
            />
          )}
          {(signup || changingPassword) && (
            <PasswordField
              label="Confirmar senha"
              value={confirmation}
              onChange={setConfirmation}
            />
          )}
          {signup && (
            <AccountTerms accepted={accepted} onChange={setAccepted} />
          )}
          {changingPassword && (
            <Link
              className="text-link"
              to={"/conta?modo=recuperar&retorno=" + returnQuery}
            >
              Solicitar novo link
            </Link>
          )}
          {login && (
            <div className="account-login-options">
              <label className="account-check">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                />
                <span>Lembrar de mim</span>
              </label>
              <Link
                className="text-link"
                to={"/conta?modo=recuperar&retorno=" + returnQuery}
              >
                Esqueci minha senha
              </Link>
            </div>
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
        {(login || signup) && (
          <button
            disabled={busy}
            className="btn secondary full account-google"
            type="button"
            onClick={google}
          >
            {signup ? "Cadastrar com Google" : "Continuar com Google"}
          </button>
        )}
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
