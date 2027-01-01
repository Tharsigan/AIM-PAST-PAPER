export const adminRoles = ["admin", "editor", "reviewer", "publisher"] as const;
export type AdminRole = (typeof adminRoles)[number];

export type AdminPermission =
  | "dashboard:read"
  | "content:read"
  | "content:write"
  | "review:approve"
  | "workflow:publish"
  | "audit:read"
  | "source:read"
  | "source:write";

export type QuestionWorkflowStatus =
  "draft" | "review" | "approved" | "published";

const rolePermissions: Record<AdminRole, readonly AdminPermission[]> = {
  admin: [
    "dashboard:read",
    "content:read",
    "content:write",
    "review:approve",
    "workflow:publish",
    "audit:read",
    "source:read",
    "source:write",
  ],
  editor: [
    "dashboard:read",
    "content:read",
    "content:write",
    "source:read",
    "source:write",
  ],
  reviewer: ["dashboard:read", "content:read", "review:approve"],
  publisher: ["dashboard:read", "content:read", "workflow:publish"],
};

export function isAdminRole(value: string): value is AdminRole {
  return adminRoles.some((role) => role === value);
}

export function hasAdminPermission(
  role: AdminRole,
  permission: AdminPermission,
) {
  return rolePermissions[role].includes(permission);
}

export function canTransitionQuestion(
  role: AdminRole,
  current: QuestionWorkflowStatus,
  next: QuestionWorkflowStatus,
) {
  if (current === next) {
    return false;
  }

  if (next === "review" && current === "draft") {
    return hasAdminPermission(role, "content:write");
  }
  if (next === "approved" && current === "review") {
    return hasAdminPermission(role, "review:approve");
  }
  if (next === "published" && current === "approved") {
    return hasAdminPermission(role, "workflow:publish");
  }
  if (next === "draft" && current === "review") {
    return hasAdminPermission(role, "review:approve");
  }
  if (next === "draft" && current !== "draft") {
    return hasAdminPermission(role, "content:write");
  }

  return false;
}

export function getWorkflowPermission(
  next: QuestionWorkflowStatus,
  current?: QuestionWorkflowStatus,
): AdminPermission {
  if (next === "approved") return "review:approve";
  if (next === "published") return "workflow:publish";
  if (next === "draft" && current === "review") return "review:approve";
  return "content:write";
}
