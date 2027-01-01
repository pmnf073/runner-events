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

// Calendar work: the events page (/admin: create, edit, delete), RSVPs of others,
// attendance and the monthly goal.
export const isEventStaff = (user) => Boolean(user && ["admin", "organizer", "event_manager"].includes(user.role));
export const canManageEvents = isEventStaff;
