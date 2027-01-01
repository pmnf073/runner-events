// User roles (backend: backend/src/utils/roles.js). Every account is a regular user
// (RSVPs, profile, own fees); the roles add up on top of that:
//   organizer: everything about events   manager: everything about fees and users
//   admin: everything
export const ROLES = ["organizer", "manager", "admin"];

export const ROLE_LABELS = { organizer: "Organizador", manager: "Gestor", admin: "Admin" };

// Accounts loaded from a backend without `roles` (during a deploy) still work.
const LEGACY = { admin: ["admin"], organizer: ["organizer", "manager"] };
export const rolesOf = (user) => (Array.isArray(user?.roles) ? user.roles : LEGACY[user?.role] || []);

export const hasRole = (user, role) => {
  const roles = rolesOf(user);
  return roles.includes("admin") || roles.includes(role);
};

export const isAdmin = (user) => hasRole(user, "admin");
// Events: calendar, the events page, RSVPs of others, attendance, import.
export const isOrganizer = (user) => hasRole(user, "organizer");
// Fees and users: members, fees, payments, users, dashboard.
export const isManager = (user) => hasRole(user, "manager");

export const rolesLabel = (user) => {
  const roles = rolesOf(user);
  return roles.length ? roles.map((r) => ROLE_LABELS[r] || r).join(" · ") : "Membro";
};
