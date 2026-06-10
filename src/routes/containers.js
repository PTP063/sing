import { Router } from 'express';
import { containerService } from '../services/containerService.js';
import { requirePrincipal } from '../middleware/auth.js';
import { loadContainer, requireContainerAccess, requireOwner } from '../middleware/access.js';
import { PERMISSION_ROLES } from '../models/Permission.js';

const router = Router();

router.use(requirePrincipal);

router.post('/', async (req, res, next) => {
  try {
    const { name, description, tags } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'name is required' });
    }

    const container = await containerService.create({
      name,
      ownerId: req.principalId,
      description,
      tags,
    });

    res.status(201).json(container);
  } catch (error) {
    next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const limit = Number(req.query.limit) || 50;
    const offset = Number(req.query.offset) || 0;
    const result = await containerService.listByOwner(req.principalId, { limit, offset });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

router.get('/:containerId', loadContainer, requireContainerAccess(PERMISSION_ROLES.READ), async (req, res) => {
  res.json(req.container);
});

router.delete(
  '/:containerId',
  loadContainer,
  requireOwner,
  async (req, res, next) => {
    try {
      const container = await containerService.archive(req.params.containerId);
      res.json(container);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
