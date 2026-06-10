import { Router } from 'express';
import { treeService } from '../services/treeService.js';
import { requirePrincipal } from '../middleware/auth.js';
import { requireContainerAccess } from '../middleware/access.js';
import { PERMISSION_ROLES } from '../models/Permission.js';
import { NODE_TYPES } from '../models/TreeNode.js';

const router = Router({ mergeParams: true });

router.use(requirePrincipal);

router.get('/tree', requireContainerAccess(PERMISSION_ROLES.READ), async (req, res, next) => {
  try {
    const startedAt = process.hrtime.bigint();
    const path = req.query.path || '/root';
    const maxDepth = req.query.maxDepth ? Number(req.query.maxDepth) : null;

    const tree = await treeService.getSubtree(req.params.containerId, path, { maxDepth });
    const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;

    res.set('X-Query-Time-Ms', elapsedMs.toFixed(3));
    res.json({
      containerId: req.params.containerId,
      path,
      elapsedMs: Number(elapsedMs.toFixed(3)),
      tree,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/children', requireContainerAccess(PERMISSION_ROLES.READ), async (req, res, next) => {
  try {
    const startedAt = process.hrtime.bigint();
    const path = req.query.path || '/root';
    const children = await treeService.getChildren(req.params.containerId, path);
    const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;

    res.set('X-Query-Time-Ms', elapsedMs.toFixed(3));
    res.json({
      containerId: req.params.containerId,
      path,
      count: children.length,
      elapsedMs: Number(elapsedMs.toFixed(3)),
      children,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/node', requireContainerAccess(PERMISSION_ROLES.READ), async (req, res, next) => {
  try {
    const path = req.query.path;
    if (!path) {
      return res.status(400).json({ error: 'path query parameter is required' });
    }

    const startedAt = process.hrtime.bigint();
    const node = await treeService.getNodeByPath(req.params.containerId, path);
    const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;

    if (!node) {
      return res.status(404).json({ error: 'Node not found', path });
    }

    res.set('X-Query-Time-Ms', elapsedMs.toFixed(3));
    res.json({ node, elapsedMs: Number(elapsedMs.toFixed(3)) });
  } catch (error) {
    next(error);
  }
});

router.get('/ancestors', requireContainerAccess(PERMISSION_ROLES.READ), async (req, res, next) => {
  try {
    const path = req.query.path;
    if (!path) {
      return res.status(400).json({ error: 'path query parameter is required' });
    }

    const ancestors = await treeService.getAncestors(req.params.containerId, path);
    res.json({ path, ancestors });
  } catch (error) {
    next(error);
  }
});

router.get('/search', requireContainerAccess(PERMISSION_ROLES.READ), async (req, res, next) => {
  try {
    const { q, type, limit } = req.query;
    if (!q) {
      return res.status(400).json({ error: 'q query parameter is required' });
    }

    const results = await treeService.searchNodes(req.params.containerId, {
      query: q,
      type,
      limit: limit ? Number(limit) : 100,
    });

    res.json({ query: q, count: results.length, results });
  } catch (error) {
    next(error);
  }
});

router.post('/nodes', requireContainerAccess(PERMISSION_ROLES.WRITE), async (req, res, next) => {
  try {
    const { parentId, parentPath, name, type, metadata } = req.body;

    if (!name || !type) {
      return res.status(400).json({ error: 'name and type are required' });
    }

    if (!Object.values(NODE_TYPES).includes(type)) {
      return res.status(400).json({ error: `type must be one of: ${Object.values(NODE_TYPES).join(', ')}` });
    }

    let resolvedParentId = parentId || null;

    if (!resolvedParentId && parentPath) {
      const parent = await treeService.getNodeByPath(req.params.containerId, parentPath);
      if (!parent) {
        return res.status(404).json({ error: 'Parent path not found', parentPath });
      }
      resolvedParentId = parent._id;
    }

    if (!resolvedParentId) {
      const root = await treeService.getNodeByPath(req.params.containerId, '/root');
      resolvedParentId = root?._id;
    }

    const node = await treeService.createNode({
      containerId: req.params.containerId,
      parentId: resolvedParentId,
      name,
      type,
      metadata,
      actorId: req.principalId,
    });

    res.status(201).json(node);
  } catch (error) {
    next(error);
  }
});

router.patch('/nodes', requireContainerAccess(PERMISSION_ROLES.WRITE), async (req, res, next) => {
  try {
    const { path, metadata } = req.body;
    if (!path || !metadata) {
      return res.status(400).json({ error: 'path and metadata are required' });
    }

    const node = await treeService.updateNodeMetadata({
      containerId: req.params.containerId,
      path,
      metadata,
      actorId: req.principalId,
    });

    res.json(node);
  } catch (error) {
    next(error);
  }
});

router.delete('/nodes', requireContainerAccess(PERMISSION_ROLES.WRITE), async (req, res, next) => {
  try {
    const path = req.query.path || req.body?.path;
    if (!path) {
      return res.status(400).json({ error: 'path is required' });
    }

    const result = await treeService.removeNode({
      containerId: req.params.containerId,
      path,
      actorId: req.principalId,
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
});

export default router;
