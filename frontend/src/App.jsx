import { BrowserRouter, Routes, Route, Link, Navigate, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import { ThemeProvider, useTheme } from "./ThemeContext";
import CalendarPage from "./pages/CalendarPage";
import EventPage from "./pages/EventPage";
import LoginPage from "./pages/LoginPage";
import AdminPage from "./pages/AdminPage";
import AdminUsersPage from "./pages/AdminUsersPage";
import AboutPage from "./pages/AboutPage";
import RegisterPage from "./pages/RegisterPage";
import RegisterSuccessPage from "./pages/RegisterSuccessPage";
import ImportPage from "./pages/ImportPage";
import MembersPage from "./pages/MembersPage";
import FeesPage from "./pages/FeesPage";
import PaymentsPage from "./pages/PaymentsPage";
import OAuthCallbackPage from "./pages/OAuthCallbackPage";
import ChangePasswordPage from "./pages/ChangePasswordPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import ProfilePage from "./pages/ProfilePage";
import DashboardPage from "./pages/DashboardPage";
import AuditPage from "./pages/AuditPage";
import AnnouncementsPage from "./pages/AnnouncementsPage";
import { roleLabel } from "./utils/roles";
import api from "./services/api";
import AppUpdateBanner, { installedAppVersion } from "./components/AppUpdateBanner";
import SplashScreen from "./components/SplashScreen";

/* ── Theme Toggle Button ── */
function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      onClick={toggleTheme}
      title={isDark ? "Mudar para tema claro" : "Mudar para tema escuro"}
      type="button"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: 32,
        height: 32,
        border: "none",
        borderRadius: 9999,
        cursor: "pointer",
        transition: "background 0.2s",
        background: "transparent",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "var(--hover-bg)")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      {isDark ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--toggle-icon-fill)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="5" />
          <line x1="12" y1="1" x2="12" y2="3" />
          <line x1="12" y1="21" x2="12" y2="23" />
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
          <line x1="1" y1="12" x2="3" y2="12" />
          <line x1="21" y1="12" x2="23" y2="12" />
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--toggle-icon-fill)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  );
}

/* ── Submenu link helper ── */
function SubmenuLink({ to, icon, label, onClick }) {
  return (
    <Link to={to} onClick={onClick}
      style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", textDecoration: "none", color: "var(--text-primary)", fontSize: 14, transition: "background 0.2s" }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "var(--hover-bg)")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "none")}>
      {icon}
      {label}
    </Link>
  );
}

function SubmenuDivider() {
  return <div style={{ height: 1, background: "var(--border-subtle)" }} />;
}

function FooterIcon({ name }) {
  if (name === "facebook") {
    return (
      <svg className="footer-social-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M14 8.5V6.75c0-.8.28-1.25 1.35-1.25H17V2.7c-.8-.08-1.62-.12-2.43-.12-2.4 0-4.05 1.46-4.05 4.14V8.5H7.8v3.14h2.72v7.78H14v-7.78h2.72l.42-3.14H14Z" fill="currentColor" />
      </svg>
    );
  }

  if (name === "instagram") {
    return (
      <svg className="footer-social-icon" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="4" width="16" height="16" rx="4.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="16.8" cy="7.2" r="1.1" fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg className="footer-social-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6.5 8.5h11l-.7 10.2a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6.5 8.5Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M9 8.5a3 3 0 0 1 6 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/* ── Pages that require login: anonymous visitors go to /login and come back after ── */
function RequireAuth({ user, children }) {
  const location = useLocation();
  if (user) return children;
  const redirect = encodeURIComponent(location.pathname + location.search);
  return <Navigate to={`/login?redirect=${redirect}`} replace />;
}

/* ── Inner App (has access to ThemeContext) ── */
function AppInner() {
  const { theme } = useTheme();
  const [user, setUser] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { pathname } = useLocation();
  // Menu: hide the link to the page we are already on (Sobre is also the home page).
  const onAbout = pathname === "/" || pathname === "/about";
  const onCalendar = pathname === "/calendar";

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      api("/auth/me")
        .then(async (r) => {
          const data = await r.json();
          if (data.authenticated) setUser(data.user);
          else localStorage.removeItem("token");
        })
        .catch((err) => {
          console.error("/auth/me error:", err);
        })
        .finally(() => setLoaded(true));
    } else {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!userMenuOpen) return;
    const handler = (e) => {
      if (!e.target.closest("[data-user-menu]")) setUserMenuOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [userMenuOpen]);

  if (!loaded) {
    return <SplashScreen />;
  }

  const navStyle = { color: "var(--text-secondary)", textDecoration: "none", transition: "color 0.2s" };
  const isAdmin = user?.role === "admin";
  const isStaff = user && ["admin", "organizer"].includes(user.role);
  const isEventManager = user?.role === "event_manager";

  const handleLogout = () => {
    setUserMenuOpen(false);
    localStorage.removeItem("token");
    setUser(null);
    api("/auth/logout", { method: "POST" }).finally(() => {
      window.location.href = "/";
    });
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", color: "var(--text-primary)" }}>

      {/* Header */}
      <header className="site-header" style={{ background: "var(--bg-header)", position: "sticky", top: 0, zIndex: 50, borderBottom: "1px solid var(--border-subtle)", transition: "background 0.3s ease" }}>
        <nav className="site-nav">
          <Link to="/" className="site-brand">
            <img className="site-brand-logo" src={theme === "light" ? "/logo-light.png" : "/logo.png"} alt="AUR" />
            <div className="site-brand-copy">
              <div className="site-brand-title" style={{ color: "var(--text-heading)" }}>
                <span className="site-brand-line">Alverca</span> <span className="site-brand-line">Urban Runners</span>
              </div>
              <div className="site-brand-subtitle" style={{ color: "var(--text-secondary)" }}>
                Vamos descobrir a cidade
              </div>
            </div>
          </Link>
          <div className="site-nav-actions">
            {!onCalendar && (
              <Link to="/calendar" className="site-nav-link" style={navStyle}
                onMouseEnter={(e) => (e.target.style.color = "var(--hover-text)")}
                onMouseLeave={(e) => (e.target.style.color = "var(--text-secondary)")}>Calendário</Link>
            )}
            {!onAbout && (
              <Link to="/about" className="site-nav-link" style={navStyle}
                onMouseEnter={(e) => (e.target.style.color = "var(--hover-text)")}
                onMouseLeave={(e) => (e.target.style.color = "var(--text-secondary)")}>Sobre</Link>
            )}

            {/* Theme toggle */}
            <ThemeToggle />

            {/* User menu (or Login) */}
            {user ? (
              <div style={{ position: "relative" }} data-user-menu>
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="site-user-button"
                  style={{ background: "none", border: "none", cursor: "pointer", borderRadius: 8, transition: "background 0.2s" }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "var(--hover-bg)")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "none")}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  <span className="site-user-name" style={{ color: "var(--text-secondary)" }}>{user.name}</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: 2 }}>
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
                {userMenuOpen && (
                  <div style={{ position: "absolute", top: "100%", right: 0, marginTop: 8, background: "var(--bg-modal)", border: "1px solid var(--border-subtle)", borderRadius: 10, overflow: "hidden", minWidth: 200, boxShadow: `0 8px 24px var(--shadow-dropdown)` }}>
                    {/* User info */}
                    <div style={{ padding: "10px 16px", borderBottom: "1px solid var(--border-subtle)" }}>
                      <div style={{ fontWeight: 600, fontSize: 14, color: "var(--text-heading)" }}>{user.name}</div>
                      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{roleLabel(user.role)}</div>
                    </div>

                    {/* Admin-only links */}
                    {isAdmin && (
                      <>
                        <SubmenuLink to="/admin/users" label="Utilizadores" onClick={() => setUserMenuOpen(false)}
                          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>} />
                        <SubmenuLink to="/admin/announcements" label="Comunicações" onClick={() => setUserMenuOpen(false)}
                          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16v16H4z" /><polyline points="22,6 12,13 2,6" /></svg>} />
                        <SubmenuLink to="/admin/audit" label="Auditoria" onClick={() => setUserMenuOpen(false)}
                          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="16" y2="17" /></svg>} />
                        <SubmenuDivider />
                      </>
                    )}

                    {/* Event manager: only the events page */}
                    {isEventManager && (
                      <>
                        <SubmenuLink to="/admin" label="Eventos" onClick={() => setUserMenuOpen(false)}
                          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>} />
                        <SubmenuDivider />
                      </>
                    )}

                    {/* Admin + Organizer links */}
                    {isStaff && (
                      <>
                        <SubmenuLink to="/dashboard" label="Painel" onClick={() => setUserMenuOpen(false)}
                          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></svg>} />
                        <SubmenuLink to="/admin" label="Eventos" onClick={() => setUserMenuOpen(false)}
                          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>} />
                        <SubmenuLink to="/import" label="Importar" onClick={() => setUserMenuOpen(false)}
                          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>} />
                        <SubmenuDivider />
                        <SubmenuLink to="/members" label="Sócios" onClick={() => setUserMenuOpen(false)}
                          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /></svg>} />
                        <SubmenuLink to="/fees" label="Anuidades" onClick={() => setUserMenuOpen(false)}
                          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>} />
                        <SubmenuLink to="/payments" label="Pagamentos" onClick={() => setUserMenuOpen(false)}
                          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2" /><line x1="1" y1="10" x2="23" y2="10" /></svg>} />
                        <SubmenuDivider />
                      </>
                    )}

                    <SubmenuLink to="/profile" label="O meu perfil" onClick={() => setUserMenuOpen(false)}
                      icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>} />
                    {!user.hasPassword && <SubmenuDivider />}

                    {/* Accounts with a local password */}
                    {user.hasPassword && (
                      <>
                        <SubmenuLink to="/change-password" label="Alterar password" onClick={() => setUserMenuOpen(false)}
                          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>} />
                        <SubmenuDivider />
                      </>
                    )}

                    {/* Logout */}
                    <button onClick={handleLogout}
                      style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "10px 16px", background: "none", border: "none", color: "var(--text-primary)", fontSize: 14, cursor: "pointer", transition: "background 0.2s" }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "var(--hover-bg)")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "none")}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <polyline points="16 17 21 12 16 7" />
                        <line x1="21" y1="12" x2="9" y2="12" />
                      </svg>
                      Sair
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/login" className="site-login-link" style={{ background: "#CC3333", color: "#fff", borderRadius: 9999, textDecoration: "none", fontWeight: 500, transition: "background 0.2s" }}
                onMouseEnter={(e) => (e.target.style.background = "#be0000")}
                onMouseLeave={(e) => (e.target.style.background = "#CC3333")}>Entrar</Link>
            )}
          </div>
        </nav>
      </header>

      <AppUpdateBanner />

      {/* Main */}
      <main className="site-main">
        <Routes>
          <Route path="/" element={<AboutPage />} />
          <Route path="/calendar" element={<RequireAuth user={user}><CalendarPage user={user} /></RequireAuth>} />
          <Route path="/event/:id" element={<RequireAuth user={user}><EventPage /></RequireAuth>} />
          <Route path="/login" element={<LoginPage setUser={setUser} />} />
          <Route path="/auth/callback" element={<OAuthCallbackPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/register-success" element={<RegisterSuccessPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/profile" element={<RequireAuth user={user}><ProfilePage user={user} setUser={setUser} /></RequireAuth>} />
          <Route path="/dashboard" element={<RequireAuth user={user}><DashboardPage user={user} /></RequireAuth>} />
          <Route path="/admin/audit" element={<RequireAuth user={user}><AuditPage user={user} /></RequireAuth>} />
          <Route path="/admin/announcements" element={<RequireAuth user={user}><AnnouncementsPage user={user} /></RequireAuth>} />
          <Route path="/admin/:id" element={<AdminPage user={user} />} />
          <Route path="/admin" element={<AdminPage user={user} />} />
          <Route path="/admin/users" element={<AdminUsersPage user={user} />} />
          <Route path="/import" element={<ImportPage user={user} />} />
          <Route path="/members" element={<MembersPage user={user} />} />
          <Route path="/fees" element={<FeesPage user={user} />} />
          <Route path="/payments" element={<PaymentsPage user={user} />} />
          <Route path="/change-password" element={<ChangePasswordPage user={user} />} />
          <Route path="/about" element={<AboutPage />} />
        </Routes>
      </main>

      {/* Footer */}
      <footer className="site-footer" style={{ borderTop: "1px solid var(--border-subtle)", background: "var(--bg-footer)", transition: "background 0.3s ease" }}>
        <div className="site-footer-inner" style={{ color: "var(--text-muted)" }}>
          <div className="site-footer-brand">
            <img className="site-footer-logo" src={theme === "light" ? "/logo-light.png" : "/logo.png"} alt="AUR" />
            <span>Alverca Urban Runners &copy; {new Date().getFullYear()}</span>
          </div>
          {installedAppVersion() && <div style={{ fontSize: 12 }}>App Android: versão {installedAppVersion()}</div>}
          <div className="site-footer-links">
            <a className="footer-social-link" href="https://www.facebook.com/alvercaurbanrunners/" target="_blank" rel="noopener noreferrer" style={{ color: "var(--text-muted)" }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "var(--hover-text)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted)")}>
              <FooterIcon name="facebook" />
              <span>Facebook</span>
            </a>
            <a className="footer-social-link" href="https://www.instagram.com/alvercaurbanrunners/" target="_blank" rel="noopener noreferrer" style={{ color: "var(--text-muted)" }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "var(--hover-text)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted)")}>
              <FooterIcon name="instagram" />
              <span>Instagram</span>
            </a>
            <a className="footer-social-link" href="https://www.uin-sports.pt/lojaonline/clubes/ps-alverca-urban-runners" target="_blank" rel="noopener noreferrer" style={{ color: "var(--text-muted)" }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "var(--hover-text)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted)")}>
              <FooterIcon name="store" />
              <span>Loja</span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ── Wrap App in ThemeProvider ── */
function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AppInner />
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
