import mongoose from 'mongoose';

const deltaEntrySchema = new mongoose.Schema(
  {
    nodeId: { type: mongoose.Schema.Types.ObjectId, ref: 'TreeNode' },
    path: { type: String, required: true },
    operation: { type: String, enum: ['add', 'modify', 'remove'], required: true },
    snapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    previousChecksum: { type: String, default: null },
    newChecksum: { type: String, default: null },
  },
  { _id: false }
);

const versionDeltaSchema = new mongoose.Schema(
  {
    containerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Container',
      required: true,
      index: true,
    },
    version: { type: Number, required: true },
    parentVersion: { type: Number, default: null },
    delta: {
      added: { type: [deltaEntrySchema], default: [] },
      modified: { type: [deltaEntrySchema], default: [] },
      removed: { type: [deltaEntrySchema], default: [] },
    },
    checksum: { type: String, required: true },
    summary: { type: String, default: '' },
    createdBy: { type: String, required: true },
  },
  { timestamps: true }
);

versionDeltaSchema.index({ containerId: 1, version: 1 }, { unique: true });
versionDeltaSchema.index({ containerId: 1, parentVersion: 1 });

export const VersionDelta = mongoose.model('VersionDelta', versionDeltaSchema);
