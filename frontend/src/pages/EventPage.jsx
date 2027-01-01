import { useState, useEffect } from "react";
import { useParams, Link, useLocation, useNavigate } from "react-router-dom";
import api from "../services/api";
import { googleCalendarUrl, downloadEventIcs } from "../utils/calendarLinks";
import { isAllDayEvent, allDayRange, displayDateForInput, localDateKey } from "../utils/format";
import AttendancePanel from "../components/AttendancePanel";
import StaffRsvpEditor from "../components/StaffRsvpEditor";

const TYPE_LABELS = {
  trail: "🏔️ Trilho",
  urban: "🏙️ Urbano",
  race: "🏅 Prova",
  training: "💪 Treino",
  social: "🎉 Social",
  meeting: "📋 Reunião",
};

const V = (name) => `var(${name})`;

const isWebUrl = (text) => /^https?:\/\/\S+$/i.test((text || "").trim());

// The event's web addresses in the order the backend checks them
// (services/linkCheck.js): a location that is only a link, then the URL field.
function linkCandidates(event) {
  const list = [];
  if (isWebUrl(event.location)) list.push(event.location.trim());
  if (isWebUrl(event.url) && !list.includes(event.url.trim())) list.push(event.url.trim());
  return list;
}

const LINK_STATUS_LABELS = {
  valid: "✅ Validado automaticamente",
  confirmed: "✅ Confirmado pela direção",
  invalid: "⚠️ Não validado",
  unreachable: "⚠️ Não foi possível abrir",
};

// Turns the web addresses inside a line of the description into links.
function linkify(text) {
  return text.split(/(https?:\/\/[^\s<>"]+)/gi).map((part, i) => (
    i % 2 === 1
      ? <a key={i} href={part.replace(/[.,;:!?)]+$/, "")} target="_blank" rel="noopener noreferrer" style={{ color: "var(--c-accent)", wordBreak: "break-all" }}>{part}</a>
      : part
  ));
}
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

const RSVP_OPTIONS = [
  { key: "going", label: "✅ Vou", active: "#059669" },
  { key: "maybe", label: "🤔 Talvez", active: "#d97706" },
  { key: "not_going", label: "❌ Não vou", active: "#dc2626" },
];

// The invitation above the answer buttons. For trainings it names the club's
// attendance goal for the training's month (the one shown on the calendar);
// attendance, not the RSVP, is what counts towards it.
function rsvpInvite({ event, goal, rsvpStatus }) {
  if (event.type === "training" && goal?.target) {
    const month = MONTHS[Number(goal.month.slice(5)) - 1];
    const missing = Math.max(0, goal.target - goal.count);
    const progress = `${goal.count} de ${goal.target}`;
    if (missing === 0) return `Meta de ${month} atingida (${progress} presenças). Confirma a tua presença e continua a puxar pela equipa!`;
    return rsvpStatus === "going"
      ? `Contamos contigo! Faltam ${missing} presenças para a meta de ${month} (${progress}).`
      : `Confirma a tua presença, aparece no treino e ajuda a equipa a atingir a meta de ${month}: faltam ${missing} presenças (${progress}).`;
  }
  if (rsvpStatus === "going") return "Contamos contigo!";
  if (event.type === "training") return "Confirma a tua presença e ajuda a equipa a saber com quantos conta no treino.";
  return "Confirma a tua presença, participa e ajuda a equipa a saber com quem conta.";
}

function RsvpButtons({ rsvpStatus, onAnswer, large }) {
  return (
    <div className={large ? "rsvp-buttons rsvp-buttons-large" : "rsvp-buttons"}>
      {RSVP_OPTIONS.map((option) => {
        const active = rsvpStatus === option.key;
        return (
          <button key={option.key} type="button" onClick={() => onAnswer(option.key)} aria-pressed={active}
            title={active ? "Toca de novo para remover a resposta" : undefined}
            style={{
              background: active ? option.active : V("--bg-input"),
              color: active ? "#fff" : V("--text-primary"),
              border: `1px solid ${active ? option.active : V("--border-subtle")}`,
            }}>
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export default function EventPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  // Coming from inside the site (e.g. the calendar on another month or with a
  // search), go back to that page instead of opening the calendar from scratch.
  const cameFromSite = location.key !== "default";
  const [event, setEvent] = useState(null);
  const [user, setUser] = useState(null);
  const [rsvps, setRsvps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [goal, setGoal] = useState(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 768px)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    api(`/api/events/${id}`)
      .then((r) => r.json())
      .then((data) => {
        setEvent(data);
        setRsvps(data.rsvps || []);
        // The goal of the training's own month.
        if (data?.type === "training" && data.date) {
          const d = new Date(data.date);
          const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
          api(`/api/attendance/goal?month=${month}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((g) => { if (g?.month) setGoal(g); })
            .catch(() => {});
        }
      })
      .finally(() => setLoading(false));
    api("/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.authenticated) setUser(data.user);
      });
  }, [id]);

  const isUpcoming = Boolean(event?.date) && new Date(event.endDate || event.date).getTime() >= Date.now();
  // On a phone the answer buttons sit in a bar fixed at the bottom of the screen.
  const showActionBar = Boolean(isMobile && user && isUpcoming);
  useEffect(() => {
    if (!showActionBar) return;
    document.body.classList.add("has-action-bar");
    return () => document.body.classList.remove("has-action-bar");
  }, [showActionBar]);

  const rsvpStatus = user ? rsvps.find((r) => r.userId === user.id)?.status ?? null : null;

  const [staffError, setStaffError] = useState("");

  // Staff: check the registration link now, or confirm it by hand.
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkError, setLinkError] = useState("");
  const runLinkCheck = async (confirmLink) => {
    if (confirmLink && !confirm("Confirmas que este link é a página de inscrições deste evento?")) return;
    setLinkBusy(true);
    setLinkError("");
    const url = linkCandidates(event).find((link) => link === event.linkCheckUrl) || linkCandidates(event)[0];
    const res = await api(`/api/events/${id}/link-check`, {
      method: "POST",
      body: JSON.stringify(confirmLink ? { confirm: true, url } : {}),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    if (res?.ok && data) setEvent((prev) => ({ ...prev, ...data }));
    else if (!res) setLinkError("Sem ligação. Tenta outra vez.");
    else if (res.status === 404 && !data?.error) setLinkError("O servidor ainda não tem esta função (falta atualizar o backend).");
    else setLinkError(data?.error || `Não foi possível validar (erro ${res.status}).`);
    setLinkBusy(false);
  };
  const removeRsvp = async (rsvp) => {
    if (!confirm(`Remover ${rsvp.user.name} da lista de quem vai?`)) return;
    setStaffError("");
    const res = await api(`/api/rsvps/${id}/users/${rsvp.userId}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) return setRsvps((prev) => prev.filter((r) => r.userId !== rsvp.userId));
    const data = res ? await res.json().catch(() => null) : null;
    if (!res) setStaffError("Sem ligação. Tenta outra vez.");
    else if (data?.error) setStaffError(data.error);
    else if (res.status === 404) setStaffError("O servidor ainda não tem esta função (falta atualizar o backend).");
    else setStaffError(`Não foi possível remover (erro ${res.status}).`);
  };

  // Clicking the option already chosen removes the answer.
  const handleRsvp = async (status) => {
    if (!user) return window.location.href = "/login";
    if (status === rsvpStatus) {
      const res = await api(`/api/rsvps/${id}`, { method: "DELETE" });
      if (res.ok) setRsvps((prev) => prev.filter((r) => r.userId !== user.id));
      return;
    }
    const res = await api("/api/rsvps", {
      method: "POST",
      body: JSON.stringify({ eventId: id, status }),
    });
    const data = await res.json();
    if (res.ok) {
      setRsvps((prev) => {
        const others = prev.filter((r) => r.userId !== user.id);
        return [...others, data];
      });
    }
  };

  if (loading) return <div style={{ display: "flex", justifyContent: "center", padding: 48 }}><div className="animate-spin" style={{ width: 32, height: 32, borderRadius: "50%", borderTop: "2px solid #CC3333" }}></div></div>;
  if (!event) return <div style={{ textAlign: "center", padding: 48, color: V("--text-secondary") }}>Evento não encontrado</div>;

  const calendarButton = {
    display: "inline-flex", alignItems: "center", minHeight: 40, padding: "8px 14px", borderRadius: 8,
    fontSize: 14, fontWeight: 500, textDecoration: "none", cursor: "pointer",
    background: V("--bg-input"), color: V("--text-primary"), border: `1px solid ${V("--border-subtle")}`,
  };
  // Events imported from TeamUp often carry the race's page (registrations)
  // in the location field, so a location that is only a web address is shown
  // as the registration link instead of as a place.
  // The "Inscrições" button only appears once the backend has validated the
  // link (or the staff confirmed it) and the link is still the event's.
  const locationIsUrl = isWebUrl(event.location);
  const candidates = linkCandidates(event);
  const linkChecked = candidates.includes(event.linkCheckUrl);
  const registrationUrl = linkChecked && ["valid", "confirmed"].includes(event.linkStatus) ? event.linkCheckUrl : null;
  // Registrations close when the event is over: after its last day for all-day
  // events, after its end (or start) for the others.
  const eventOver = isAllDayEvent(event)
    ? localDateKey(new Date()) > allDayRange(event).last
    : new Date(event.endDate || event.date).getTime() < Date.now();
  const registrationButton = {
    ...calendarButton, minHeight: 48, padding: "12px 24px", fontSize: 16, fontWeight: 700,
    background: "var(--c-accent)", color: "#fff", border: "1px solid var(--c-accent)",
  };
  const date = new Date(event.date);
  const allDay = isAllDayEvent(event);
  const endDate = event.endDate ? new Date(event.endDate) : null;
  const goingCount = rsvps.filter((r) => r.status === "going").length;
  const maybeCount = rsvps.filter((r) => r.status === "maybe").length;
  const isStaff = Boolean(user && (user.role === "admin" || user.role === "organizer"));
  // Staff mark attendance at the training on a phone, so the list comes first for them.
  const attendance = user && <AttendancePanel eventId={id} rsvps={rsvps} isStaff={isStaff} />;

  return (
    <div className="max-w-3xl mx-auto">
      <Link to="/calendar" className="text-primary-light" style={{ fontSize: 14, marginBottom: 16, display: "inline-block", textDecoration: "none", minHeight: 32 }}
        onClick={(e) => { if (cameFromSite) { e.preventDefault(); navigate(-1); } }}
        onMouseEnter={e => e.target.style.textDecoration = "underline"}
        onMouseLeave={e => e.target.style.textDecoration = "none"}>← Voltar ao calendário</Link>

      {isStaff && attendance}

      {/* Event Header */}
      <div style={{ background: V("--bg-card"), borderRadius: 12, border: `1px solid ${V("--border-subtle")}`, padding: 24, marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "start", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
          <div>
            <span style={{ fontSize: 14, fontWeight: 500, color: V("--text-secondary") }}>{TYPE_LABELS[event.type] || event.type}</span>
            <h1 style={{ fontSize: 24, fontWeight: 700, marginTop: 4, color: V("--text-heading") }}>{event.title}</h1>
          </div>
          {event.club && <span style={{ background: V("--hover-bg"), padding: "4px 12px", borderRadius: 9999, fontSize: 14, color: V("--text-secondary") }}>{event.club}</span>}
        </div>

        {/* Event Image */}
        {event.imageUrl && (
          <div style={{ marginTop: 24 }}>
            <img src={event.imageUrl} alt={event.title} style={{ width: "100%", maxHeight: 384, objectFit: "contain", borderRadius: 8 }} onError={(e) => e.target.style.display = "none"} />
          </div>
        )}

        {/* Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" style={{ marginTop: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 20 }}>📅</span>
            <div>
              <div style={{ fontSize: 14, color: V("--text-secondary") }}>Data</div>
              <div style={{ fontWeight: 500, color: V("--text-primary") }}>{(() => {
                if (allDay) {
                  const { first, last } = allDayRange(event);
                  return first === last ? displayDateForInput(first) : `${displayDateForInput(first)} a ${displayDateForInput(last)}`;
                }
                const dd = String(date.getDate()).padStart(2, "0");
                const mm = String(date.getMonth() + 1).padStart(2, "0");
                const yyyy = date.getFullYear();
                return `${dd}/${mm}/${yyyy}`;
              })()}</div>
              <div style={{ fontSize: 14, color: V("--text-secondary") }}>
                {allDay ? "Dia inteiro (hora por anunciar)" : <>
                  {date.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}
                  {endDate && ` — ${endDate.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}`}
                </>}
              </div>
            </div>
          </div>
          {event.location && !locationIsUrl && (
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 20 }}>📍</span>
              <div>
                <div style={{ fontSize: 14, color: V("--text-secondary") }}>Local</div>
                <div style={{ fontWeight: 500, color: V("--text-primary") }}>{event.location}</div>
              </div>
            </div>
          )}
          {event.distance && (
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 20 }}>📏</span>
              <div>
                <div style={{ fontSize: 14, color: V("--text-secondary") }}>Distância</div>
                <div style={{ fontWeight: 500, color: V("--text-primary") }}>{event.distance} km</div>
              </div>
            </div>
          )}
          {event.elevation && (
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 20 }}>⛰️</span>
              <div>
                <div style={{ fontSize: 14, color: V("--text-secondary") }}>Elevação</div>
                <div style={{ fontWeight: 500, color: V("--text-primary") }}>{event.elevation}m</div>
              </div>
            </div>
          )}
        </div>

        {registrationUrl && (
          <div style={{ marginTop: 20 }}>
            {eventOver ? (
              <>
                <button type="button" disabled aria-disabled="true" style={{ ...registrationButton, opacity: 0.45, cursor: "not-allowed" }}>
                  📝 Inscrições
                </button>
                <div style={{ marginTop: 6, fontSize: 13, color: V("--text-secondary") }}>O evento já terminou.</div>
              </>
            ) : (
              <a href={registrationUrl} target="_blank" rel="noopener noreferrer" style={registrationButton}>
                📝 Inscrições
              </a>
            )}
            {!eventOver && event.linkStatus === "valid" && event.linkReason && (
              <div style={{ marginTop: 6, fontSize: 13, color: V("--text-secondary") }}>{event.linkReason}</div>
            )}
          </div>
        )}

        {isStaff && candidates.length > 0 && (
          <div style={{ marginTop: 16, padding: 12, borderRadius: 8, border: `1px dashed ${V("--border-subtle")}`, fontSize: 14 }}>
            <div style={{ color: V("--text-secondary"), marginBottom: 4 }}>Link de inscrições (só a direção vê isto)</div>
            <div style={{ fontWeight: 600, color: V("--text-primary") }}>
              {linkChecked ? LINK_STATUS_LABELS[event.linkStatus] || "⏳ Por validar" : "⏳ Por validar"}
            </div>
            {linkChecked && event.linkReason && event.linkStatus !== "confirmed" && (
              <div style={{ color: V("--text-secondary"), marginTop: 2 }}>{event.linkReason}</div>
            )}
            {candidates.map((link) => (
              <div key={link} style={{ marginTop: 4 }}>
                <a href={link} target="_blank" rel="noopener noreferrer" style={{ color: "var(--c-accent)", wordBreak: "break-all" }}>{link}</a>
              </div>
            ))}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
              <button type="button" onClick={() => runLinkCheck(false)} disabled={linkBusy} style={calendarButton}>
                {linkBusy ? "A validar..." : "🔄 Validar agora"}
              </button>
              {!registrationUrl && (
                <button type="button" onClick={() => runLinkCheck(true)} disabled={linkBusy} style={calendarButton}>
                  Confirmar link manualmente
                </button>
              )}
            </div>
            {linkError && <div style={{ color: "#dc2626", marginTop: 6 }}>{linkError}</div>}
          </div>
        )}

        {/* Add to calendar */}
        <div style={{ marginTop: 20, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontSize: 14, color: V("--text-secondary"), width: "100%" }}>Adicionar ao calendário</span>
          <a href={googleCalendarUrl(event, window.location.href)} target="_blank" rel="noopener noreferrer" style={calendarButton}>
            Google Calendar
          </a>
          <button type="button" onClick={() => downloadEventIcs(event, window.location.href)} style={calendarButton}>
            Apple / Outlook (.ics)
          </button>
        </div>

        {/* Description */}
        {event.description && (
          <div style={{ marginTop: 24, padding: 16, background: V("--bg-input"), borderRadius: 8 }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, color: V("--text-secondary"), marginBottom: 8 }}>Descrição</h3>
            <div style={{ color: V("--text-primary"), whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
              {event.description.split("\n").map((line, i) => {
                const trimmed = line.trim();
                if (trimmed === "") {
                  return <div key={i} style={{ height: 12 }} />;
                }
                if (trimmed.startsWith("- ") && !trimmed.includes("\n")) {
                  return (
                    <div key={i} style={{ marginBottom: 4, marginTop: 8, fontWeight: 600 }}>
                      {linkify(line)}
                    </div>
                  );
                }
                return (
                  <div key={i} style={{ marginBottom: 2, paddingLeft: 16 }}>
                    {linkify(line)}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* RSVP Section */}
      <div style={{ background: V("--bg-card"), borderRadius: 12, border: `1px solid ${V("--border-subtle")}`, padding: 24 }}>
        <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, color: V("--text-heading") }}>Participação</h3>

        {user ? (
          showActionBar ? null : (
            <div style={{ marginBottom: 20 }}>
              {isUpcoming && <p style={{ fontSize: 15, color: V("--text-primary"), margin: "0 0 12px", lineHeight: 1.45 }}>{rsvpInvite({ event, goal, rsvpStatus })}</p>}
              <RsvpButtons rsvpStatus={rsvpStatus} onAnswer={handleRsvp} />
            </div>
          )
        ) : (
          <p style={{ fontSize: 14, color: V("--text-secondary"), marginBottom: 16 }}>
            <Link to="/login" style={{ color: "var(--c-accent)", textDecoration: "none" }}>Inicia sessão</Link> para confirmar participação.
          </p>
        )}

        {/* RSVP Summary */}
        <div style={{ display: "flex", gap: 24, fontSize: 14, marginBottom: 16 }}>
          <span style={{ color: "var(--c-success)", fontWeight: 500 }}>✅ {goingCount} vão</span>
          <span style={{ color: "var(--c-warning)", fontWeight: 500 }}>🤔 {maybeCount} talvez</span>
        </div>

        {/* Attendees List (admins and organizers can remove people) */}
        {rsvps.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: isStaff ? 4 : 8 }}>
            {rsvps.filter((r) => r.status === "going").map((rsvp) => (
              <div key={rsvp.userId} style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 14, minHeight: isStaff ? 40 : undefined }}>
                {rsvp.user.avatar && <img src={rsvp.user.avatar} alt="" style={{ width: 24, height: 24, borderRadius: "50%" }} />}
                <span style={{ color: V("--text-primary"), flex: 1, minWidth: 0 }}>{rsvp.user.name}</span>
                {isStaff && (
                  <button type="button" onClick={() => removeRsvp(rsvp)} aria-label={`Remover ${rsvp.user.name}`}
                    style={{ minHeight: 36, padding: "4px 12px", borderRadius: 8, fontSize: 13, cursor: "pointer",
                      background: "transparent", color: V("--text-secondary"), border: `1px solid ${V("--border-subtle")}` }}>
                    Remover
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {staffError && <p style={{ color: "var(--c-danger)", fontSize: 14, margin: "8px 0 0" }}>{staffError}</p>}
        {isStaff && <StaffRsvpEditor eventId={id} rsvps={rsvps} onChange={setRsvps} />}
      </div>

      {!isStaff && <div style={{ marginTop: 24 }}>{attendance}</div>}

      {showActionBar && (
        <div className="rsvp-action-bar" role="region" aria-label="Confirmar presença"
          style={{ background: V("--bg-header"), borderTop: `1px solid ${V("--border-subtle")}` }}>
          <p style={{ color: V("--text-primary") }}>{rsvpInvite({ event, goal, rsvpStatus })}</p>
          <RsvpButtons rsvpStatus={rsvpStatus} onAnswer={handleRsvp} large />
        </div>
      )}

      {/* Edit Button for Admin/Organizer */}
      {isStaff && (
        <div style={{ marginTop: 24, textAlign: "center" }}>
          <Link to={`/admin/${id}`} style={{ background: "#CC3333", color: "#fff", padding: "8px 16px", borderRadius: 8, textDecoration: "none", fontSize: 14, fontWeight: 500, transition: "background 0.2s" }}
            onMouseEnter={(e) => e.target.style.background = "#be0000"}
            onMouseLeave={(e) => e.target.style.background = "#CC3333"}>
            Editar Evento
          </Link>
        </div>
      )}
    </div>
  );
}
