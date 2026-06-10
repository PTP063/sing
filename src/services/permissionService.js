import { Permission, PERMISSION_ROLES } from '../models/Permission.js';
import { AppError } from '../utils/errors.js';
import { normalizePath } from '../utils/tree.js';

const ROLE_RANK = {
  [PERMISSION_ROLES.READ]: 1,
  [PERMISSION_ROLES.WRITE]: 2,
  [PERMISSION_ROLES.ADMIN]: 3,
};

export class PermissionService {
  async grant({ containerId, principalId, role, grantedBy, componentId = null, componentPath = null, expiresAt = null }) {
    const filter = {
      containerId,
      principalId,
      componentId: componentId || null,
      componentPath: componentPath ? normalizePath(componentPath) : null,
    };

    const permission = await Permission.findOneAndUpdate(
      filter,
      { ...filter, role, grantedBy, expiresAt },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return permission;
  }

  async revoke({ containerId, principalId, componentId = null, componentPath = null }) {
    const result = await Permission.deleteOne({
      containerId,
      principalId,
      componentId: componentId || null,
      componentPath: componentPath ? normalizePath(componentPath) : null,
    });

    return result.deletedCount > 0;
  }

  async listForContainer(containerId) {
    return Permission.find({ containerId }).sort({ principalId: 1, componentPath: 1 }).lean();
  }

  async resolveEffectiveRole({ containerId, principalId, nodePath = '/', ownerId }) {
    if (principalId === ownerId) {
      return PERMISSION_ROLES.ADMIN;
    }

    const now = new Date();
    const permissions = await Permission.find({
      containerId,
      principalId,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    }).lean();

    const normalizedTarget = normalizePath(nodePath);
    let effectiveRole = null;

    for (const permission of permissions) {
      const scopePath = permission.componentPath ? normalizePath(permission.componentPath) : '/';
      const applies =
        scopePath === '/' ||
        normalizedTarget === scopePath ||
        normalizedTarget.startsWith(`${scopePath}/`);

      if (!applies) continue;

      if (!effectiveRole || ROLE_RANK[permission.role] > ROLE_RANK[effectiveRole]) {
        effectiveRole = permission.role;
      }
    }

    return effectiveRole;
  }

  async assertAccess({ container, principalId, requiredRole, nodePath = '/' }) {
    const effectiveRole = await this.resolveEffectiveRole({
      containerId: container._id,
      principalId,
      nodePath,
      ownerId: container.ownerId,
    });

    if (!effectiveRole || ROLE_RANK[effectiveRole] < ROLE_RANK[requiredRole]) {
      throw new AppError('Insufficient permissions for this component', 403, {
        requiredRole,
        effectiveRole,
        path: nodePath,
      });
    }

    return effectiveRole;
  }
}

export const permissionService = new PermissionService();
