import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PERMISSION_ROLES } from '../src/models/Permission.js';

const ROLE_RANK = {
  [PERMISSION_ROLES.READ]: 1,
  [PERMISSION_ROLES.WRITE]: 2,
  [PERMISSION_ROLES.ADMIN]: 3,
};

function resolveRole(permissions, targetPath) {
  let effectiveRole = null;

  for (const permission of permissions) {
    const scopePath = permission.componentPath || '/';
    const applies =
      scopePath === '/' ||
      targetPath === scopePath ||
      targetPath.startsWith(`${scopePath}/`);

    if (!applies) continue;

    if (!effectiveRole || ROLE_RANK[permission.role] > ROLE_RANK[effectiveRole]) {
      effectiveRole = permission.role;
    }
  }

  return effectiveRole;
}

describe('permission resolution', () => {
  it('picks the highest role that applies to a path', () => {
    const permissions = [
      { componentPath: '/root', role: PERMISSION_ROLES.READ },
      { componentPath: '/root/projects', role: PERMISSION_ROLES.WRITE },
    ];

    assert.equal(resolveRole(permissions, '/root/projects/app'), PERMISSION_ROLES.WRITE);
    assert.equal(resolveRole(permissions, '/root/docs'), PERMISSION_ROLES.READ);
  });
});
