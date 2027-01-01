// User roles (the backend's list is ALLOWED.userRole in backend/src/utils/http.js).
// Every role is also a regular user (RSVPs, profile, own fees).
export const ROLE_LABELS = {
  admin: "Admin",
  organizer: "Organizador",
  event_manager: "Gestor de eventos",
  member: "Membro",
};

export const roleLabel = (role) => ROLE_LABELS[role] || role;

export const isAdmin = (user) => user?.role === "admin";

// Direção: users, members, fees, payments and the dashboard.
export const isStaff = (user) => Boolean(user && ["admin", "organizer"].includes(user.role));

// Calendar work: RSVPs of others, attendance, the monthly goal and editing events.
export const isEventStaff = (user) => Boolean(user && ["admin", "organizer", "event_manager"].includes(user.role));

// The events page (/admin): create, edit and delete events.
export const canManageEvents = (user) => Boolean(user && ["admin", "event_manager"].includes(user.role));
