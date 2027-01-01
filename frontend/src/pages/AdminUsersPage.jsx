import { useEffect, useState, useCallback } from "react";
import DateInput from "../components/DateInput";
import useBackToClose from "../hooks/useBackToClose";
import { ROLES, ROLE_LABELS, isAdmin, rolesOf } from "../utils/roles";

const API_URL = import.meta.env.VITE_API_URL || "";
const V = (name) => `var(${name})`;

const STATUS_COLORS = {
  pending: { bg: "rgba(234,179,8,0.15)", text: "var(--c-warning)" },
  active: { bg: "rgba(34,197,94,0.15)", text: "var(--c-success)" },
  inactive: { bg: "rgba(156,163,175,0.15)", text: "#9ca3af" },
  banned: { bg: "rgba(239,68,68,0.15)", text: "var(--c-danger)" },
};

const STATUS_LABELS = { pending: "Pendente", active: "Ativo", inactive: "Inativo", banned: "Banido" };

const ROLE_COLORS = {
  admin: { bg: "rgba(239,68,68,0.15)", text: "var(--c-danger)" },
  organizer: { bg: "rgba(59,130,246,0.15)", text: "var(--c-info)" },
  manager: { bg: "rgba(234,179,8,0.15)", text: "#ca8a04" },
  member: { bg: "rgba(156,163,175,0.15)", text: "#9ca3af" },
};

export default function AdminUsersPage({ user: currentUser }) {
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({});
  const [filter, setFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [editId, setEditId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [rejectId, setRejectId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  // "back" no telemóvel fecha a edição/janela aberta em vez de sair da página
  useBackToClose(editId !== null, () => setEditId(null));
  useBackToClose(rejectId !== null, () => { setRejectId(null); setRejectReason(""); });

  useEffect(() => {
    const media = window.matchMedia("(max-width: 768px)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const token = localStorage.getItem("token") || "";
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, statsRes] = await Promise.all([
        fetch(`${API_URL}/api/admin/users`, { headers }).then((r) => r.json()),
        fetch(`${API_URL}/api/admin/users/stats`, { headers }).then((r) => r.json()),
      ]);
      setUsers(usersRes);
      setStats(statsRes);
    } catch (e) {
      console.error("Failed to fetch data:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const filtered = users.filter((u) => {
    if (filter !== "all" && u.status !== filter) return false;
    if (roleFilter === "member" && rolesOf(u).length) return false;
    if (roleFilter !== "all" && roleFilter !== "member" && !rolesOf(u).includes(roleFilter)) return false;
    if (search) {
      const s = search.toLowerCase();
      return (u.name || "").toLowerCase().includes(s) || (u.email || "").toLowerCase().includes(s) || (u.phone || "").includes(s);
    }
    return true;
  });

  const doAction = async (userId, action, reason) => {
    setActionLoading(userId);
    try {
      const body = { action };
      if (reason) body.reason = reason;
      const res = await fetch(`${API_URL}/api/admin/users/${userId}/registration`, {
        method: "PUT", headers, body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "Erro ao processar");
        return;
      }
      setRejectId(null);
      setRejectReason("");
      setActionLoading(null);
      fetchData();
    } catch (e) {
      alert("Erro de ligação");
      setActionLoading(null);
    }
  };

  const doSaveEdit = async (userId) => {
    try {
      const res = await fetch(`${API_URL}/api/admin/users/${userId}`, {
        method: "PUT", headers, body: JSON.stringify(editForm),
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "Erro ao atualizar");
        return;
      }
      setEditId(null);
      fetchData();
    } catch (e) {
      alert("Erro de ligação");
    }
  };

  const doDelete = async (userId) => {
    setActionLoading(userId);
    try {
      const res = await fetch(`${API_URL}/api/admin/users/${userId}`, {
        method: "DELETE", headers,
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "Erro ao eliminar");
        return;
      }
      fetchData();
    } catch (e) {
      alert("Erro de ligação");
    } finally {
      setActionLoading(null);
    }
  };

  const openEdit = (user) => {
    setEditId(user.id);
    setEditForm({
      name: user.name, email: user.email, roles: rolesOf(user), status: user.status,
      phone: user.phone || "", altContact: user.altContact || "",
      address: user.address || "", dob: user.dob ? user.dob.split("T")[0] : "",
      nif: user.nif || "", notes: user.notes || "",
    });
  };

  const inputStyle = { width: "100%", padding: "8px 10px", background: V("--bg-input"), border: `1px solid ${V("--border-input")}`, borderRadius: 6, color: V("--text-primary"), fontSize: isMobile ? 16 : 13, outline: "none", boxSizing: "border-box" };
  const selectStyle = { padding: "8px 10px", background: V("--bg-input"), border: `1px solid ${V("--border-input")}`, borderRadius: 6, color: V("--text-primary"), fontSize: isMobile ? 16 : 13, outline: "none", width: isMobile ? "100%" : undefined, minWidth: 0 };
  const labelStyle = { fontSize: 11, color: V("--text-secondary"), marginBottom: 2, display: "block" };
  const actionBtn = { padding: "6px 12px", minWidth: isMobile ? 44 : undefined, minHeight: isMobile ? 36 : undefined, border: "none", borderRadius: 6, cursor: "pointer", fontSize: 14, fontWeight: 600 };
  const badgeStyle = (c) => ({ padding: "2px 10px", borderRadius: 12, fontSize: 11, fontWeight: 600, background: c.bg, color: c.text, textTransform: "uppercase" });

  return (
    <div style={{ padding: isMobile ? 0 : "20px 0" }}>
      <h1 style={{ fontSize: isMobile ? 22 : 18, fontWeight: 700, color: V("--text-heading"), margin: isMobile ? "0 0 12px" : "0 0 20px" }}>Gestão de utilizadores</h1>

      {/* Stats: tocar num número filtra a lista por esse estado. */}
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "repeat(4, minmax(0, 1fr))" : "repeat(auto-fill, minmax(120px, 1fr))", gap: isMobile ? 8 : 12, marginBottom: isMobile ? 12 : 20 }}>
        {[
          { label: "Total", status: "all", val: stats.total || 0, color: "var(--c-info)" },
          { label: "Pendentes", status: "pending", val: stats.pending || 0, color: "var(--c-warning)" },
          { label: "Ativos", status: "active", val: stats.active || 0, color: "var(--c-success)" },
          { label: "Inativos", status: "inactive", val: stats.inactive || 0, color: V("--text-secondary") },
        ].map((s) => {
          const selected = filter === s.status;
          return (
            <button key={s.label} type="button" onClick={() => setFilter(s.status)} aria-pressed={selected}
              style={{ background: V("--bg-card"), borderRadius: 8, border: `1px solid ${selected ? s.color : V("--border-subtle")}`, padding: isMobile ? "8px 4px" : "12px 16px", textAlign: "center", cursor: "pointer", font: "inherit" }}>
              <div style={{ fontSize: isMobile ? 20 : 24, fontWeight: 700, color: s.color }}>{s.val}</div>
              <div style={{ fontSize: isMobile ? 11 : 12, color: V("--text-secondary") }}>{s.label}</div>
            </button>
          );
        })}
      </div>

      {/* Filters: no telemóvel a pesquisa ocupa a linha e os dois filtros ficam lado a lado. */}
      <div style={{ display: isMobile ? "grid" : "flex", gridTemplateColumns: "1fr 1fr", gap: 8, flexWrap: "wrap", marginBottom: isMobile ? 12 : 16 }}>
        <input
          placeholder="Pesquisar nome, email, telefone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ padding: "8px 12px", background: V("--bg-input"), border: `1px solid ${V("--border-input")}`, borderRadius: 6, color: V("--text-primary"), fontSize: isMobile ? 16 : 14, flex: "1 1 200px", outline: "none", gridColumn: "1 / -1", minWidth: 0 }}
        />
        <select value={filter} onChange={(e) => setFilter(e.target.value)} style={selectStyle}>
          <option value="all">Todos os estados</option>
          <option value="pending">⏳ Pendentes</option>
          <option value="active">✅ Ativos</option>
          <option value="inactive">Inativos</option>
          <option value="banned">🚫 Banidos</option>
        </select>
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} style={selectStyle}>
          <option value="all">Todas as funções</option>
          <option value="admin">Admin</option>
          <option value="organizer">Organizador</option>
          <option value="manager">Gestor</option>
          <option value="member">Só membro</option>
        </select>
      </div>

      {loading ? (
        <p style={{ color: V("--text-secondary"), textAlign: "center", padding: 40 }}>A carregar...</p>
      ) : filtered.length === 0 ? (
        <p style={{ color: V("--text-secondary"), textAlign: "center", padding: 40 }}>Sem resultados.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {filtered.map((user) => (
            <div key={user.id} style={{ background: V("--bg-card"), borderRadius: 8, border: `1px solid ${V("--border-subtle")}`, padding: "12px 16px" }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: V("--border-subtle"), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 600, color: V("--text-primary"), flexShrink: 0 }}>
                  {user.avatar
                    ? <img src={user.avatar} alt="" style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }} />
                    : (user.name || "U").charAt(0).toUpperCase()}
                </div>

                <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, color: V("--text-heading"), marginBottom: 2 }}>{user.name}</div>
                  <div style={{ fontSize: 12, color: V("--text-secondary") }}>
                    {user.email}{user.phone ? ` · ${user.phone}` : ""}
                  </div>
                  {user._count?.rsvps > 0 && (
                    <div style={{ fontSize: 11, color: "var(--c-info)" }}>{user._count.rsvps} RSVPs</div>
                  )}
                </div>

                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {rolesOf(user).length === 0 && <span style={badgeStyle(ROLE_COLORS.member)}>Membro</span>}
                  {rolesOf(user).map((r) => <span key={r} style={badgeStyle(ROLE_COLORS[r] || ROLE_COLORS.member)}>{ROLE_LABELS[r] || r}</span>)}
                  <span style={badgeStyle(STATUS_COLORS[user.status] || STATUS_COLORS.pending)}>{STATUS_LABELS[user.status] || user.status}</span>
                </div>

                <div style={{ display: "flex", gap: 6, flexShrink: 0, marginLeft: isMobile ? "auto" : 0 }}>
                  {user.status === "pending" || user.status === "inactive" ? (
                    <button onClick={() => doAction(user.id, "approve")} disabled={actionLoading === user.id} title="Ativar" aria-label="Ativar" style={{ ...actionBtn, background: "#22c55e", color: "#fff" }}>✅</button>
                  ) : null}
                  {user.status === "active" ? (
                    <button onClick={() => { setRejectId(user.id); }} disabled={actionLoading === user.id} title="Desativar" aria-label="Desativar" style={{ ...actionBtn, background: "#6b7280", color: "#fff" }}>⏸</button>
                  ) : null}
                  <button onClick={() => { if (editId === user.id) setEditId(null); else openEdit(user); }} title="Editar" aria-label="Editar" style={{ ...actionBtn, background: V("--border-subtle"), color: V("--text-primary") }}>✏️</button>
                  {user.status === "pending" && isAdmin(currentUser) ? (
                    <button onClick={() => { if (confirm(`Eliminar ${user.name}? Esta ação não pode ser desfeita.`)) doDelete(user.id); }} disabled={actionLoading === user.id} title="Eliminar" aria-label="Eliminar" style={{ ...actionBtn, background: "#ef4444", color: "#fff" }}>🗑️</button>
                  ) : null}
                </div>
              </div>

              {/* Reject panel */}
              {rejectId === user.id && (
                <div style={{ background: V("--bg-input"), borderRadius: 8, padding: 16, marginTop: 12 }}>
                  <p style={{ color: "var(--c-danger)", fontSize: 14, margin: "0 0 8px" }}>Desativar utilizador — {user.name}</p>
                  <input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Motivo (opcional)" style={{ ...inputStyle, marginBottom: 8 }} />
                  <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                    <button onClick={() => { setRejectId(null); setRejectReason(""); }} style={{ ...actionBtn, background: "#374151", color: "#e5e7eb" }}>Cancelar</button>
                    <button onClick={() => doAction(user.id, "reject", rejectReason)} style={{ ...actionBtn, background: "#ef4444", color: "#fff" }}>Desativar</button>
                  </div>
                </div>
              )}

              {/* Edit panel */}
              {editId === user.id && (
                <div style={{ background: V("--bg-input"), borderRadius: 8, padding: isMobile ? 12 : 16, marginTop: 12, display: "grid", gap: "8px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 8 }}>
                    <div><label style={labelStyle}>Nome</label><input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} style={inputStyle} /></div>
                    <div><label style={labelStyle}>Email</label><input value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} style={inputStyle} /></div>
                    <div>
                      <label style={labelStyle}>Perfis (acumuláveis; sem nenhum = membro{isAdmin(currentUser) ? "" : "; só o admin altera"})</label>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", minHeight: isMobile ? 44 : 36, alignItems: "center" }}>
                        {ROLES.map((r) => {
                          const checked = editForm.roles.includes(r);
                          // Only an admin changes roles (the backend checks it too).
                          const locked = !isAdmin(currentUser);
                          return (
                            <label key={r} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: isMobile ? 15 : 13, color: V(locked ? "--text-muted" : "--text-primary"), cursor: locked ? "not-allowed" : "pointer", minHeight: 32 }}>
                              <input type="checkbox" checked={checked} disabled={locked}
                                onChange={() => setEditForm({ ...editForm, roles: checked ? editForm.roles.filter((x) => x !== r) : [...editForm.roles, r] })}
                                style={{ width: 18, height: 18 }} />
                              {ROLE_LABELS[r]}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                    <div><label style={labelStyle}>Estado</label><select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} style={selectStyle}><option value="pending">Pendente</option><option value="active">Ativo</option><option value="inactive">Inativo</option><option value="banned">Banido</option></select></div>
                    <div><label style={labelStyle}>Telefone</label><input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} style={inputStyle} /></div>
                    <div><label style={labelStyle}>Contacto Alternativo</label><input value={editForm.altContact} onChange={(e) => setEditForm({ ...editForm, altContact: e.target.value })} style={inputStyle} /></div>
                    <div style={{ gridColumn: "1 / -1" }}><label style={labelStyle}>Morada</label><input value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} style={inputStyle} /></div>
                    <div><label style={labelStyle}>Data de Nascimento</label><DateInput birthDate value={editForm.dob} onChange={(dob) => setEditForm({ ...editForm, dob })} style={inputStyle} /></div>
                    <div><label style={labelStyle}>NIF</label><input value={editForm.nif} onChange={(e) => setEditForm({ ...editForm, nif: e.target.value })} inputMode="numeric" maxLength={9} placeholder="Para recibos" style={inputStyle} /></div>
                    <div style={{ gridColumn: "1 / -1" }}><label style={labelStyle}>Notas</label><textarea value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} style={{ ...inputStyle, minHeight: 60, resize: "vertical" }} /></div>
                  </div>
                  <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 8 }}>
                    <button onClick={() => setEditId(null)} style={{ ...actionBtn, background: "#374151", color: "#e5e7eb" }}>Cancelar</button>
                    <button onClick={() => doSaveEdit(user.id)} style={{ ...actionBtn, background: "#CC3333", color: "#fff" }}>Guardar</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
