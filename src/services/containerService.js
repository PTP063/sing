import { Container } from '../models/Container.js';
import { TreeNode, NODE_TYPES } from '../models/TreeNode.js';
import { AppError, assertFound } from '../utils/errors.js';

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export class ContainerService {
  async create({ name, ownerId, description = '', tags = [] }) {
    const slug = slugify(name);

    const existing = await Container.findOne({ slug });
    if (existing) {
      throw new AppError('Container slug already exists', 409);
    }

    const container = await Container.create({
      name,
      slug,
      ownerId,
      description,
      metadata: { tags },
    });

    await TreeNode.create({
      containerId: container._id,
      parentId: null,
      name: 'root',
      type: NODE_TYPES.DIRECTORY,
      path: '/root',
      depth: 0,
      metadata: { tags: ['system-root'] },
    });

    const rootNode = await TreeNode.findOne({ containerId: container._id, path: '/root' });
    container.rootNodeId = rootNode._id;
    container.metadata.totalNodes = 1;
    container.metadata.totalDirectories = 1;
    await container.save();

    return container;
  }

  async getById(containerId) {
    return assertFound(await Container.findById(containerId).lean(), 'Container');
  }

  async getBySlug(slug) {
    return assertFound(await Container.findOne({ slug: slug.toLowerCase() }).lean(), 'Container');
  }

  async listByOwner(ownerId, { limit = 50, offset = 0 } = {}) {
    const [items, total] = await Promise.all([
      Container.find({ ownerId, isArchived: false })
        .sort({ updatedAt: -1 })
        .skip(offset)
        .limit(limit)
        .lean(),
      Container.countDocuments({ ownerId, isArchived: false }),
    ]);

    return { items, total, limit, offset };
  }

  async archive(containerId) {
    const container = assertFound(await Container.findById(containerId), 'Container');
    container.isArchived = true;
    await container.save();
    return container;
  }
}

export const containerService = new ContainerService();
