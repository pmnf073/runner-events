// User roles. Every account is a regular user (RSVPs, profile, own fees); on top of
// that a user can hold any of these roles, which add up:
//   organizer: everything about events (calendar, RSVPs of others, attendance, import)
//   manager:   everything about fees and users (members, fees, payments, users, dashboard)
//   admin:     everything (includes the two above, plus announcements and the audit log)
export const ROLES = ["organizer", "manager", "admin"];

export const rolesOf = (user) => (Array.isArray(user?.roles) ? user.roles : []);

// True when the user holds the role, or is admin.
export const hasRole = (user, role) => {
  const roles = rolesOf(user);
  return roles.includes("admin") || roles.includes(role);
};

// Cleans a roles list from a request: only known roles, no repeats, fixed order.
// Returns null when the input is not a list or holds an unknown role.
export function normalizeRoles(input) {
  if (!Array.isArray(input)) return null;
  if (input.some((r) => !ROLES.includes(r))) return null;
  return ROLES.filter((r) => input.includes(r));
}
