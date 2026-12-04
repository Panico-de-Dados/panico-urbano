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
  Navigate,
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
import { canAdmin, selectedCity } from "./domain";
import Team from "./features/Team";
import NativeLinks from "./mobile/NativeLinks";
import { isNative, nativeSettings } from "./mobile/storage";
import PushSettings, { PushListener, clearPushDevice, supportsMobilePush } from "./mobile/PushSettings";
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
      () => document.documentElement.dataset.theme !== "light",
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
  }, [location.key]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.querySelector('meta[name="theme-color"]').content = dark
      ? "#111416"
      : "#f8f9fc";
    if (isNative) {
      void nativeSettings.setItem("pu-dark", String(dark)).catch(() => {});
    } else {
      try { localStorage.setItem("pu-dark", String(dark)); } catch {}
    }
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
      await clearPushDevice();
      await repository.logout();
      setUser(null);
      navigate("/");
    } catch (e) {
      setAuthError(e);
    }
  }
  const allLinks = [
    ["/", House, "Início"],
    ["/mapa", Map, "Mapa"],
    ["/minhas", ClipboardList, "Minhas ocorrências"],
    ["/sobre", Info, "Sobre o projeto"],
    ["/perguntas", CircleHelp, "Perguntas frequentes"],
  ];
  const links = user ? allLinks : allLinks.filter(([path]) => path === "/mapa");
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
          {user && supportsMobilePush && (
            <NavLink to="/avisos">Avisos perto de mim</NavLink>
          )}
          {canAdmin(user) && (
            <NavLink to="/admin">
              <ShieldCheck size={19} />
              Painel da equipe
            </NavLink>
          )}
          {user?.role === "reviewer" && (
            <NavLink to="/revisao"><ShieldCheck size={19} /> Revisar ocorrências</NavLink>
          )}
          {user?.role === "owner" && (
            <NavLink to="/equipe"><UserPlus size={19} /> Gerenciar equipe</NavLink>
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
            <strong>{selectedCity.name}, {selectedCity.state}</strong>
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
        <NativeLinks />
        {ready && user && <PushListener />}
        <main id="conteudo" className="screen-transition">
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
          ) : !user && !["/conta", "/mapa"].includes(location.pathname) ? (
            <Navigate
              to={location.pathname === "/registrar" ? "/conta?modo=cadastro&retorno=/registrar" : "/mapa"}
              replace
            />
          ) : (
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/mapa" element={<MapPage />} />
              <Route path="/registrar" element={<ReportForm />} />
              <Route path="/minhas" element={<MyReports />} />
              {user && supportsMobilePush && <Route path="/avisos" element={<PushSettings user={user} />} />}
              <Route path="/ocorrencias/:id" element={<Detail />} />
              <Route path="/conta" element={<Account />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/revisao" element={<Admin reviewOnly />} />
              <Route path="/equipe" element={<Team />} />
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
