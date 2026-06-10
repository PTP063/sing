import mongoose from 'mongoose';

const containerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: '' },
    ownerId: { type: String, required: true, index: true },
    currentVersion: { type: Number, default: 1 },
    rootNodeId: { type: mongoose.Schema.Types.ObjectId, ref: 'TreeNode', default: null },
    metadata: {
      tags: { type: [String], default: [] },
      totalNodes: { type: Number, default: 0 },
      totalDirectories: { type: Number, default: 0 },
      totalFiles: { type: Number, default: 0 },
    },
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true }
);

containerSchema.index({ ownerId: 1, slug: 1 });
containerSchema.index({ ownerId: 1, createdAt: -1 });

export const Container = mongoose.model('Container', containerSchema);
