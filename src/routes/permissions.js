import { Router } from 'express';
import { permissionService } from '../services/permissionService.js';
import { requirePrincipal } from '../middleware/auth.js';
import { loadContainer, requireOwner } from '../middleware/access.js';
import { PERMISSION_ROLES } from '../models/Permission.js';

const router = Router({ mergeParams: true });

router.use(requirePrincipal);

router.get('/', loadContainer, requireOwner, async (req, res, next) => {
  try {
    const permissions = await permissionService.listForContainer(req.params.containerId);
    res.json({ containerId: req.params.containerId, permissions });
  } catch (error) {
    next(error);
  }
});

router.post('/', loadContainer, requireOwner, async (req, res, next) => {
  try {
    const { principalId, role, componentId, componentPath, expiresAt } = req.body;

    if (!principalId || !role) {
      return res.status(400).json({ error: 'principalId and role are required' });
    }

    if (!Object.values(PERMISSION_ROLES).includes(role)) {
      return res.status(400).json({ error: `role must be one of: ${Object.values(PERMISSION_ROLES).join(', ')}` });
    }

    const permission = await permissionService.grant({
      containerId: req.params.containerId,
      principalId,
      role,
      grantedBy: req.principalId,
      componentId,
      componentPath,
      expiresAt,
    });

    res.status(201).json(permission);
  } catch (error) {
    next(error);
  }
});

router.delete('/', loadContainer, requireOwner, async (req, res, next) => {
  try {
    const { principalId, componentId, componentPath } = req.body;

    if (!principalId) {
      return res.status(400).json({ error: 'principalId is required' });
    }

    const removed = await permissionService.revoke({
      containerId: req.params.containerId,
      principalId,
      componentId,
      componentPath,
    });

    res.json({ removed });
  } catch (error) {
    next(error);
  }
});

router.get('/effective', loadContainer, async (req, res, next) => {
  try {
    const role = await permissionService.resolveEffectiveRole({
      containerId: req.params.containerId,
      principalId: req.principalId,
      nodePath: req.query.path || '/',
      ownerId: req.container.ownerId,
    });

    res.json({
      principalId: req.principalId,
      path: req.query.path || '/',
      role,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
