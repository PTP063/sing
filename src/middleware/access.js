import { containerService } from '../services/containerService.js';
import { permissionService } from '../services/permissionService.js';
import { PERMISSION_ROLES } from '../models/Permission.js';
import { AppError } from '../utils/errors.js';

export function requireContainerAccess(requiredRole = PERMISSION_ROLES.READ) {
  return async (req, _res, next) => {
    try {
      const container = await containerService.getById(req.params.containerId);
      req.container = container;

      await permissionService.assertAccess({
        container,
        principalId: req.principalId,
        requiredRole,
        nodePath: req.query.path || req.body?.path || '/',
      });

      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export async function loadContainer(req, _res, next) {
  try {
    req.container = await containerService.getById(req.params.containerId);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireOwner(req, _res, next) {
  if (req.container.ownerId !== req.principalId) {
    return next(new AppError('Only the container owner can perform this action', 403));
  }
  return next();
}
