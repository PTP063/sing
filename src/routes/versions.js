import { Router } from 'express';
import { versionService } from '../services/versionService.js';
import { requirePrincipal } from '../middleware/auth.js';
import { requireContainerAccess } from '../middleware/access.js';
import { PERMISSION_ROLES } from '../models/Permission.js';

const router = Router({ mergeParams: true });

router.use(requirePrincipal);

router.get('/', requireContainerAccess(PERMISSION_ROLES.READ), async (req, res, next) => {
  try {
    const limit = Number(req.query.limit) || 50;
    const offset = Number(req.query.offset) || 0;
    const result = await versionService.listVersions(req.params.containerId, { limit, offset });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

router.get('/:version', requireContainerAccess(PERMISSION_ROLES.READ), async (req, res, next) => {
  try {
    const version = await versionService.getVersion(req.params.containerId, Number(req.params.version));
    res.json(version);
  } catch (error) {
    next(error);
  }
});

router.get('/:version/replay', requireContainerAccess(PERMISSION_ROLES.READ), async (req, res, next) => {
  try {
    const replay = await versionService.replayToVersion(req.params.containerId, Number(req.params.version));
    res.json(replay);
  } catch (error) {
    next(error);
  }
});

export default router;
