import { test } from "node:test";
import assert from "node:assert/strict";
import { hasRole, normalizeRoles } from "../src/utils/roles.js";

test("hasRole: admin holds every role", () => {
  const admin = { roles: ["admin"] };
  assert.ok(hasRole(admin, "organizer"));
  assert.ok(hasRole(admin, "manager"));
  assert.ok(hasRole(admin, "admin"));
});

test("hasRole: roles add up and do not leak", () => {
  const org = { roles: ["organizer"] };
  assert.ok(hasRole(org, "organizer"));
  assert.ok(!hasRole(org, "manager"));
  assert.ok(!hasRole(org, "admin"));
  const both = { roles: ["organizer", "manager"] };
  assert.ok(hasRole(both, "organizer") && hasRole(both, "manager") && !hasRole(both, "admin"));
  assert.ok(!hasRole({ roles: [] }, "organizer"));
  assert.ok(!hasRole(null, "organizer"));
});

test("normalizeRoles", () => {
  assert.deepEqual(normalizeRoles(["manager", "organizer", "manager"]), ["organizer", "manager"]);
  assert.deepEqual(normalizeRoles([]), []);
  assert.equal(normalizeRoles(["member"]), null);
  assert.equal(normalizeRoles("admin"), null);
});
