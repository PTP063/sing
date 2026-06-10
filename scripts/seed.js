import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { Container } from '../src/models/Container.js';
import { TreeNode, NODE_TYPES } from '../src/models/TreeNode.js';
import { Permission, PERMISSION_ROLES } from '../src/models/Permission.js';
import { VersionDelta } from '../src/models/VersionDelta.js';
import { containerService } from '../src/services/containerService.js';

const OWNER_ID = 'owner-001';
const READER_ID = 'reader-001';
const TARGET_DIRECTORIES = Number(process.env.SEED_DIRECTORIES) || 10_000;
const BATCH_SIZE = 1000;

async function clearDatabase() {
  await Promise.all([
    Container.deleteMany({}),
    TreeNode.deleteMany({}),
    Permission.deleteMany({}),
    VersionDelta.deleteMany({}),
  ]);
}

async function seedMassiveTree(containerId, rootNode) {
  let created = 0;

  while (created < TARGET_DIRECTORIES) {
    const batch = [];
    const limit = Math.min(BATCH_SIZE, TARGET_DIRECTORIES - created);

    for (let i = 0; i < limit; i += 1) {
      const index = created + i + 1;
      const name = `dir-${String(index).padStart(5, '0')}`;
      const path = `/root/${name}`;

      batch.push({
        containerId,
        parentId: rootNode._id,
        name,
        type: NODE_TYPES.DIRECTORY,
        path,
        depth: 1,
        ancestorIds: [rootNode._id],
        metadata: {
          tags: ['seed', 'benchmark'],
          custom: { seedIndex: String(index) },
        },
      });
    }

    await TreeNode.insertMany(batch, { ordered: true });
    created += limit;
    process.stdout.write(`\rInserted ${created.toLocaleString()} / ${TARGET_DIRECTORIES.toLocaleString()} directories`);
  }

  process.stdout.write('\n');

  const nestedBase = await TreeNode.findOne({ containerId, path: '/root/dir-00001' }).lean();
  const nestedDirs = Array.from({ length: 50 }, (_, index) => {
    const name = `nested-${String(index + 1).padStart(2, '0')}`;
    const path = `${nestedBase.path}/${name}`;
    return {
      containerId,
      parentId: nestedBase._id,
      name,
      type: NODE_TYPES.DIRECTORY,
      path,
      depth: 2,
      ancestorIds: [rootNode._id, nestedBase._id],
      metadata: { tags: ['seed', 'nested'] },
    };
  });

  await TreeNode.insertMany(nestedDirs, { ordered: true });

  const totalNodes = await TreeNode.countDocuments({ containerId, isDeleted: false });
  const totalDirectories = await TreeNode.countDocuments({
    containerId,
    type: NODE_TYPES.DIRECTORY,
    isDeleted: false,
  });

  await Container.updateOne(
    { _id: containerId },
    {
      $set: {
        'metadata.totalNodes': totalNodes,
        'metadata.totalDirectories': totalDirectories,
        'metadata.totalFiles': totalNodes - totalDirectories,
      },
    }
  );

  return totalDirectories;
}

async function main() {
  console.log(`Seeding Singularity with ${TARGET_DIRECTORIES.toLocaleString()} directories...`);
  await connectDatabase();
  await clearDatabase();

  const container = await containerService.create({
    name: 'Massive Benchmark Container',
    ownerId: OWNER_ID,
    description: '10k directory stress-test payload for sub-50ms retrieval benchmarks',
    tags: ['benchmark', 'demo'],
  });

  const root = await TreeNode.findOne({ containerId: container._id, path: '/root' }).lean();
  const directoriesCreated = await seedMassiveTree(container._id, root);

  await Permission.create({
    containerId: container._id,
    principalId: READER_ID,
    role: PERMISSION_ROLES.READ,
    componentPath: '/root',
    grantedBy: OWNER_ID,
  });

  console.log('Seed complete.');
  console.log({
    containerId: String(container._id),
    slug: container.slug,
    directoriesCreated,
    ownerHeader: OWNER_ID,
    readerHeader: READER_ID,
  });

  await disconnectDatabase();
}

main().catch(async (error) => {
  console.error('Seed failed:', error);
  await disconnectDatabase();
  process.exit(1);
});
