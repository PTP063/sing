import { Container } from '../models/Container.js';
import { TreeNode, NODE_TYPES } from '../models/TreeNode.js';
import { buildTreeFromFlatNodes, normalizePath } from '../utils/tree.js';
import { AppError, assertFound } from '../utils/errors.js';
import { versionService } from './versionService.js';

export class TreeService {
  async createNode({
    containerId,
    parentId = null,
    name,
    type,
    metadata = {},
    actorId,
  }) {
    const container = assertFound(await Container.findById(containerId), 'Container');

    let parent = null;
    let path = `/${name}`;
    let depth = 0;
    let ancestorIds = [];

    if (parentId) {
      parent = assertFound(
        await TreeNode.findOne({ _id: parentId, containerId, isDeleted: false }),
        'Parent node'
      );

      if (parent.type !== NODE_TYPES.DIRECTORY) {
        throw new AppError('Parent node must be a directory', 400);
      }

      path = TreeNode.buildPath(parent.path, name);
      depth = parent.depth + 1;
      ancestorIds = [...parent.ancestorIds, parent._id];
    }

    const existing = await TreeNode.findOne({ containerId, path, isDeleted: false });
    if (existing) {
      throw new AppError(`Node already exists at path ${path}`, 409);
    }

    const node = await TreeNode.create({
      containerId,
      parentId,
      name,
      type,
      path,
      depth,
      ancestorIds,
      metadata,
      version: container.currentVersion,
    });

    const inc = {
      'metadata.totalNodes': 1,
      ...(type === NODE_TYPES.DIRECTORY
        ? { 'metadata.totalDirectories': 1 }
        : { 'metadata.totalFiles': 1 }),
    };

    await Container.updateOne({ _id: containerId }, { $inc: inc });

    if (!container.rootNodeId && !parentId) {
      await Container.updateOne({ _id: containerId }, { rootNodeId: node._id });
    }

    await versionService.recordDelta({
      containerId,
      createdBy: actorId,
      summary: `Added ${type} ${path}`,
      delta: {
        added: [
          {
            nodeId: node._id,
            path,
            operation: 'add',
            snapshot: node.toObject(),
            newChecksum: node.metadata.checksum,
          },
        ],
        modified: [],
        removed: [],
      },
    });

    return node;
  }

  async getNodeByPath(containerId, path) {
    const normalized = normalizePath(path);
    if (normalized === '/') {
      return null;
    }

    return TreeNode.findOne({ containerId, path: normalized, isDeleted: false }).lean();
  }

  async getSubtree(containerId, rootPath = '/', { maxDepth = null } = {}) {
    const normalized = normalizePath(rootPath);
    const filter = { containerId, isDeleted: false };

    if (normalized !== '/') {
      const rootNode = assertFound(await this.getNodeByPath(containerId, normalized), 'Tree node');
      filter.$or = [{ _id: rootNode._id }, { ancestorIds: rootNode._id }];
    } else {
      filter.parentId = null;
    }

    if (maxDepth !== null) {
      const rootDepth = normalized === '/' ? -1 : (await this.getNodeByPath(containerId, normalized))?.depth ?? 0;
      filter.depth = { $lte: rootDepth + maxDepth };
    }

    const nodes = await TreeNode.find(filter)
      .select('_id parentId name type path depth metadata version ancestorIds')
      .sort({ depth: 1, path: 1 })
      .lean();

    if (normalized === '/') {
      return buildTreeFromFlatNodes(nodes);
    }

    const rootNode = nodes.find((node) => node.path === normalized);
    return rootNode ? buildTreeFromFlatNodes(nodes, rootNode._id) : [];
  }

  async getChildren(containerId, parentPath = '/') {
    const normalized = normalizePath(parentPath);

    if (normalized === '/') {
      return TreeNode.find({ containerId, parentId: null, isDeleted: false })
        .sort({ type: 1, name: 1 })
        .lean();
    }

    const parent = assertFound(await this.getNodeByPath(containerId, normalized), 'Tree node');
    return TreeNode.find({ containerId, parentId: parent._id, isDeleted: false })
      .sort({ type: 1, name: 1 })
      .lean();
  }

  async getAncestors(containerId, path) {
    const node = assertFound(await this.getNodeByPath(containerId, path), 'Tree node');

    if (!node.ancestorIds?.length) {
      return [];
    }

    return TreeNode.find({ _id: { $in: node.ancestorIds } })
      .sort({ depth: 1 })
      .lean();
  }

  async searchNodes(containerId, { query, type = null, limit = 100 } = {}) {
    const filter = {
      containerId,
      isDeleted: false,
      name: { $regex: query, $options: 'i' },
    };

    if (type) {
      filter.type = type;
    }

    return TreeNode.find(filter).sort({ path: 1 }).limit(limit).lean();
  }

  async updateNodeMetadata({ containerId, path, metadata, actorId }) {
    const node = assertFound(await TreeNode.findOne({ containerId, path: normalizePath(path), isDeleted: false }), 'Tree node');

    const previous = node.toObject();
    node.metadata = { ...node.metadata.toObject?.() ?? node.metadata, ...metadata };
    node.version += 1;
    await node.save();

    await versionService.recordDelta({
      containerId,
      createdBy: actorId,
      summary: `Modified metadata for ${node.path}`,
      delta: {
        added: [],
        modified: [
          {
            nodeId: node._id,
            path: node.path,
            operation: 'modify',
            snapshot: node.toObject(),
            previousChecksum: previous.metadata?.checksum,
            newChecksum: node.metadata?.checksum,
          },
        ],
        removed: [],
      },
    });

    return node;
  }

  async removeNode({ containerId, path, actorId }) {
    const node = assertFound(
      await TreeNode.findOne({ containerId, path: normalizePath(path), isDeleted: false }),
      'Tree node'
    );

    const descendants = await TreeNode.find({
      containerId,
      $or: [{ _id: node._id }, { ancestorIds: node._id }],
      isDeleted: false,
    });

    const removedEntries = descendants.map((entry) => ({
      nodeId: entry._id,
      path: entry.path,
      operation: 'remove',
      snapshot: entry.toObject(),
      previousChecksum: entry.metadata?.checksum,
    }));

    await TreeNode.updateMany(
      { _id: { $in: descendants.map((entry) => entry._id) } },
      { $set: { isDeleted: true } }
    );

    const dirCount = descendants.filter((entry) => entry.type === NODE_TYPES.DIRECTORY).length;
    const fileCount = descendants.length - dirCount;

    await Container.updateOne(
      { _id: containerId },
      {
        $inc: {
          'metadata.totalNodes': -descendants.length,
          'metadata.totalDirectories': -dirCount,
          'metadata.totalFiles': -fileCount,
        },
      }
    );

    await versionService.recordDelta({
      containerId,
      createdBy: actorId,
      summary: `Removed subtree at ${node.path}`,
      delta: {
        added: [],
        modified: [],
        removed: removedEntries,
      },
    });

    return { removedCount: descendants.length, path: node.path };
  }
}

export const treeService = new TreeService();
