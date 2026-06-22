import { cache } from "react";
import {
  PermissionLevel,
  PermissionResource,
  PermissionScope,
  SystemRole,
} from "@prisma/client";
import {
  DEFAULT_PERMISSION_TEMPLATES,
  PERMISSION_LEVEL_ORDER,
  PERMISSION_SCOPE_ORDER,
  decodePermissionActions,
} from "@/lib/permission-template-config";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/permissions";

type PermissionRuleLike = {
  resource: PermissionResource;
  level: PermissionLevel;
  scope: PermissionScope;
  actions: string | null;
};

export type EffectivePermissionRule = {
  resource: PermissionResource;
  level: PermissionLevel;
  scope: PermissionScope;
  scopes: PermissionScope[];
  actions: string[];
};

export type EffectivePermissions = Partial<
  Record<PermissionResource, EffectivePermissionRule>
>;

function betterLevel(a: PermissionLevel, b: PermissionLevel) {
  return PERMISSION_LEVEL_ORDER[a] >= PERMISSION_LEVEL_ORDER[b] ? a : b;
}

function betterScope(a: PermissionScope, b: PermissionScope) {
  return PERMISSION_SCOPE_ORDER[a] >= PERMISSION_SCOPE_ORDER[b] ? a : b;
}

function fallbackRulesForRole(systemRole: SystemRole): EffectivePermissions {
  const template = DEFAULT_PERMISSION_TEMPLATES.find((item) => item.systemRole === systemRole);
  const result: EffectivePermissions = {};
  for (const rule of template?.rules ?? []) {
    result[rule.resource] = {
      resource: rule.resource,
      level: rule.level,
      scope: rule.scope,
      scopes: [rule.scope],
      actions: rule.actions ?? [],
    };
  }
  return result;
}

function mergePermissionRule(result: EffectivePermissions, rule: PermissionRuleLike) {
  const existing = result[rule.resource];
  const actions = new Set([
    ...(existing?.actions ?? []),
    ...decodePermissionActions(rule.actions),
  ]);
  const scopes = new Set([...(existing?.scopes ?? []), rule.scope]);

  result[rule.resource] = {
    resource: rule.resource,
    level: existing ? betterLevel(existing.level, rule.level) : rule.level,
    scope: existing ? betterScope(existing.scope, rule.scope) : rule.scope,
    scopes: Array.from(scopes),
    actions: Array.from(actions),
  };
}

export async function getUserPermissions(userId: string): Promise<EffectivePermissions> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      systemRole: true,
      PermissionTemplateMember: {
        include: {
          PermissionTemplate: {
            include: {
              PermissionRule: true,
            },
          },
        },
      },
      memberships: {
        include: {
          projectRole: {
            include: {
              ProjectRolePermissionTemplate: {
                include: {
                  PermissionTemplate: {
                    include: {
                      PermissionRule: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!user) return {};

  const hasUserTemplates = user.PermissionTemplateMember.length > 0;
  const hasProjectRoleTemplates = user.memberships.some(
    (membership) => membership.projectRole.ProjectRolePermissionTemplate.length > 0,
  );

  if (!hasUserTemplates && !hasProjectRoleTemplates) {
    return fallbackRulesForRole(user.systemRole);
  }

  const result: EffectivePermissions = {};

  for (const membership of user.PermissionTemplateMember) {
    for (const rule of membership.PermissionTemplate.PermissionRule) {
      mergePermissionRule(result, rule);
    }
  }

  for (const membership of user.memberships) {
    for (const roleTemplate of membership.projectRole.ProjectRolePermissionTemplate) {
      for (const rule of roleTemplate.PermissionTemplate.PermissionRule) {
        mergePermissionRule(result, rule);
      }
    }
  }

  return result;
}

/**
 * Cached version of getUserPermissions — deduplicates calls within a single request.
 * All hasPermission() / getPermissionRule() / getPermissionScope() calls in the same
 * HTTP request share one Prisma query result instead of each firing its own.
 */
export const getUserPermissionsCached = cache(getUserPermissions);

export async function getPermissionRule(
  user: SessionUser,
  resource: PermissionResource,
) {
  const permissions = await getUserPermissionsCached(user.id);
  return (
    permissions[resource] ?? {
      resource,
      level: PermissionLevel.NONE,
      scope: PermissionScope.NONE,
      scopes: [PermissionScope.NONE],
      actions: [],
    }
  );
}

export async function hasPermission(
  user: SessionUser,
  resource: PermissionResource,
  minLevel: PermissionLevel = PermissionLevel.READ,
  action?: string,
) {
  const rule = await getPermissionRule(user, resource);
  const levelOk = PERMISSION_LEVEL_ORDER[rule.level] >= PERMISSION_LEVEL_ORDER[minLevel];
  if (!levelOk) return false;
  if (!action) return true;
  return rule.level === PermissionLevel.MANAGE || rule.actions.includes(action);
}

export async function getPermissionScope(
  user: SessionUser,
  resource: PermissionResource,
) {
  const rule = await getPermissionRule(user, resource);
  return rule.scope;
}

export async function getPermissionScopes(
  user: SessionUser,
  resource: PermissionResource,
) {
  const rule = await getPermissionRule(user, resource);
  return rule.scopes;
}
