import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import {
  Routes,
  Route,
  NavLink,
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  House,
  Map,
  ClipboardList,
  Info,
  CircleHelp,
  LogIn,
  LogOut,
  UserPlus,
  ShieldCheck,
  MapPin,
  Menu,
  X,
  Sun,
  Moon,
} from "lucide-react";
import { repository, DEMO, configured, supabase } from "./data/repository";
import { Loading, ErrorMessage } from "./components/Common";
import {
  Home,
  MapPage,
  MyReports,
  InfoPage,
  NotFound,
} from "./features/Public";
import ReportForm from "./features/ReportForm";
import { Detail, Admin } from "./features/Management";
import Account from "./features/Account";
const Context = createContext(null);
export const useApp = () => useContext(Context);
export function useReports(scope = "public") {
  const { user, revision } = useApp();
  const [rows, setRows] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(null);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    if (!configured) {
      setLoading(false);
      return;
    }
    repository
      .list(scope, user)
      .then((r) => alive && setRows(r))
      .catch((e) => alive && setError(e))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [scope, user, revision]);
  return { rows, loading, error };
}
function Brand() {
  return (
    <Link to="/" className="brand" aria-label="Pânico Urbano início">
      <img
        className="brand-mark"
        src="/brand.svg"
        alt=""
        width="54"
        height="64"
      />
      <strong>
        PÂNICO<span>URBANO</span>
      </strong>
    </Link>
  );
}
export default function App() {
  const [user, setUser] = useState(null),
    [ready, setReady] = useState(false),
    [authError, setAuthError] = useState(null),
    [revision, setRevision] = useState(0),
    [open, setOpen] = useState(false),
    [dark, setDark] = useState(
      () => localStorage.getItem("pu-dark") === "true",
    );
  const location = useLocation(),
    navigate = useNavigate();
  const refresh = useCallback(() => setRevision((v) => v + 1), []);
  useEffect(() => {
    let active = true;
    let latest = 0;
    async function syncSession(request) {
      try {
        const current = await repository.session();
        if (!active || request !== latest) return;
        setUser(current);
        setAuthError(null);
      } catch (error) {
        if (active && request === latest) setAuthError(error);
      } finally {
        if (active && request === latest) setReady(true);
      }
    }
    const sub = supabase?.auth.onAuthStateChange((event) => {
      if (!active) return;
      const request = ++latest;
      if (event === "SIGNED_OUT") {
        setUser(null);
        setAuthError(null);
        setReady(true);
        return;
      }
      setTimeout(() => {
        if (active && request === latest) void syncSession(request);
      }, 0);
    });
    if (!supabase) void syncSession(++latest);
    return () => {
      active = false;
      sub?.data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.key]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("pu-dark", String(dark));
  }, [dark]);
  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event) {
      if (event.key !== "Escape") return;
      setOpen(false);
      document.getElementById("mobile-menu-toggle")?.focus();
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);
  async function logout() {
    try {
      await repository.logout();
      setUser(null);
      navigate("/");
    } catch (e) {
      setAuthError(e);
    }
  }
  const links = [
    ["/", House, "Início"],
    ["/mapa", Map, "Mapa"],
    ["/minhas", ClipboardList, "Minhas ocorrências"],
    ["/sobre", Info, "Sobre o projeto"],
    ["/perguntas", CircleHelp, "Perguntas frequentes"],
  ];
  return (
    <Context.Provider value={{ user, setUser, refresh, revision }}>
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <header className="mobile-header">
        <Link to="/">
          <img src="/brand.svg" alt="" width="24" height="28" />
          PÂNICO <b>URBANO</b>
        </Link>
        <button
          id="mobile-menu-toggle"
          type="button"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          aria-expanded={open}
          aria-controls="sidebar"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </header>
      {open && (
        <button
          className="nav-overlay"
          aria-label="Fechar menu"
          onClick={() => setOpen(false)}
        />
      )}
      <aside id="sidebar" className={"sidebar " + (open ? "open" : "")}>
        <Brand />
        <div className="sidebar-rule" />
        <nav aria-label="Navegação principal">
          {links.map(([to, Icon, text]) => (
            <NavLink end={to === "/"} key={to} to={to}>
              <Icon size={19} />
              {text}
            </NavLink>
          ))}
          {user?.role === "admin" && (
            <NavLink to="/admin">
              <ShieldCheck size={19} />
              Painel da equipe
            </NavLink>
          )}
        </nav>
        <div className="sidebar-bottom">
          {user ? (
            <>
              <Link className="btn outline" to="/minhas">
                <ClipboardList size={17} /> Minha conta
              </Link>
              <button className="btn primary" onClick={logout}>
                <LogOut size={17} />
                Sair da conta
              </button>
            </>
          ) : (
            <>
              <Link className="btn primary" to="/conta">
                <LogIn size={18} />
                Entrar
              </Link>
              <Link className="btn outline" to="/conta?modo=cadastro">
                <UserPlus size={17} />
                Cadastrar-se
              </Link>
            </>
          )}
        </div>
      </aside>
      <div
        className={
          "app-main" + (location.pathname === "/" ? " home-shell" : "")
        }
      >
        <header className="topbar">
          <span>
            <MapPin size={16} />
            <strong>Sorocaba, SP</strong>
          </span>
          <div>
            {user && <span className="topbar-account">{user.name}</span>}
            {DEMO && <span className="demo-label">DEMONSTRAÇÃO</span>}
            <button
              type="button"
              className="theme-button"
              aria-pressed={dark}
              aria-label={dark ? "Ativar tema claro" : "Ativar tema escuro"}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>
        <main id="conteudo">
          <ErrorMessage error={authError} />
          {!configured ? (
            <div className="page">
              <h1>Configure o ambiente</h1>
              <p>
                Defina VITE_DEMO_MODE=true para demonstração ou configure as
                credenciais publicáveis do Supabase conforme o README.
              </p>
            </div>
          ) : !ready ? (
            <Loading />
          ) : (
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/mapa" element={<MapPage />} />
              <Route path="/registrar" element={<ReportForm />} />
              <Route path="/minhas" element={<MyReports />} />
              <Route path="/ocorrencias/:id" element={<Detail />} />
              <Route path="/conta" element={<Account />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/sobre" element={<InfoPage />} />
              <Route path="/perguntas" element={<InfoPage faq />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          )}
        </main>
        <footer className="footer">
          <span>
            © {new Date().getFullYear()} Pânico Urbano · Pânico de Dados
          </span>
          <span>Projeto acadêmico SENAI · Sem vínculo com a Prefeitura</span>
        </footer>
      </div>
    </Context.Provider>
  );
}
