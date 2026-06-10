import { VersionDelta } from '../models/VersionDelta.js';
import { Container } from '../models/Container.js';
import { computeChecksum } from '../utils/checksum.js';
import { AppError, assertFound } from '../utils/errors.js';

export class VersionService {
  async recordDelta({ containerId, createdBy, summary = '', delta }) {
    const container = assertFound(await Container.findById(containerId), 'Container');

    const nextVersion = container.currentVersion + 1;
    const checksum = computeChecksum({ containerId, version: nextVersion, delta });

    const versionRecord = await VersionDelta.create({
      containerId,
      version: nextVersion,
      parentVersion: container.currentVersion,
      delta,
      checksum,
      summary,
      createdBy,
    });

    container.currentVersion = nextVersion;
    await container.save();

    return versionRecord;
  }

  async getVersion(containerId, version) {
    return assertFound(
      await VersionDelta.findOne({ containerId, version }).lean(),
      'Version'
    );
  }

  async listVersions(containerId, { limit = 50, offset = 0 } = {}) {
    const [items, total] = await Promise.all([
      VersionDelta.find({ containerId })
        .sort({ version: -1 })
        .skip(offset)
        .limit(limit)
        .lean(),
      VersionDelta.countDocuments({ containerId }),
    ]);

    return { items, total, limit, offset };
  }

  async replayToVersion(containerId, targetVersion) {
    const versions = await VersionDelta.find({
      containerId,
      version: { $lte: targetVersion },
    })
      .sort({ version: 1 })
      .lean();

    if (versions.length === 0) {
      throw new AppError('No versions available to replay', 404);
    }

    const reconstructed = new Map();

    for (const record of versions) {
      for (const entry of record.delta.removed) {
        reconstructed.delete(entry.path);
      }

      for (const entry of [...record.delta.modified, ...record.delta.added]) {
        if (entry.snapshot) {
          reconstructed.set(entry.path, entry.snapshot);
        }
      }
    }

    return {
      containerId,
      targetVersion,
      nodes: [...reconstructed.values()],
    };
  }
}

export const versionService = new VersionService();
