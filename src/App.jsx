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
  Building2,
  Heart,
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
      <div className="brand-symbol">
        <MapPin size={56} strokeWidth={1.7} />
        <Building2 size={23} />
      </div>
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
    repository
      .session()
      .then(setUser)
      .catch(setAuthError)
      .finally(() => setReady(true));
    const sub = supabase?.auth.onAuthStateChange(() => {
      setTimeout(
        () => repository.session().then(setUser).catch(setAuthError),
        0,
      );
    });
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("pu-dark", String(dark));
  }, [dark]);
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
    ["/mapa", Map, "Mapa de ocorrências"],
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
          PÂNICO <b>URBANO</b>
        </Link>
        <button
          aria-label={open ? "Fechar menu" : "Abrir menu"}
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
      <aside className={"sidebar " + (open ? "open" : "")}>
        <Brand />
        <div className="sidebar-rule" />
        <span className="nav-label">NOSSA CIDADE</span>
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
          <div className="sidebar-note">
            <div className="community-icon">
              <Heart size={19} />
            </div>
            <strong>
              A mudança começa
              <br />
              com você.
            </strong>
            <p>
              Uma cidade melhor é uma
              <br />
              construção de todos.
            </p>
          </div>
          {user ? (
            <>
              <span className="user-name">Olá, {user.name.split(" ")[0]}</span>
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
                Criar uma conta
              </Link>
            </>
          )}
          <p className="sidebar-credit">
            PÂNICO DE DADOS · SENAI
            <br />
            PROJETO ACADÊMICO
          </p>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <span>
            <MapPin size={16} />
            <strong>Sorocaba, SP</strong>
            <span className="location-label">
              Nossa cidade. Nossa responsabilidade.
            </span>
          </span>
          <div>
            {DEMO && <span className="demo-label">DEMONSTRAÇÃO</span>}
            <button
              className="theme-button"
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
