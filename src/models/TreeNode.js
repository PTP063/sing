import mongoose from 'mongoose';

export const NODE_TYPES = Object.freeze({
  DIRECTORY: 'directory',
  FILE: 'file',
});

const treeNodeSchema = new mongoose.Schema(
  {
    containerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Container',
      required: true,
      index: true,
    },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TreeNode',
      default: null,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: Object.values(NODE_TYPES), required: true },
    path: { type: String, required: true },
    depth: { type: Number, required: true, min: 0 },
    ancestorIds: {
      type: [mongoose.Schema.Types.ObjectId],
      default: [],
    },
    metadata: {
      size: { type: Number, default: 0 },
      mimeType: { type: String, default: null },
      checksum: { type: String, default: null },
      tags: { type: [String], default: [] },
      custom: { type: Map, of: String, default: {} },
    },
    version: { type: Number, default: 1 },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// O(log n) metadata lookups via compound B-tree indexes
treeNodeSchema.index({ containerId: 1, path: 1 }, { unique: true });
treeNodeSchema.index({ containerId: 1, parentId: 1, name: 1 });
treeNodeSchema.index({ containerId: 1, depth: 1, type: 1 });
treeNodeSchema.index({ containerId: 1, ancestorIds: 1 });
treeNodeSchema.index({ containerId: 1, isDeleted: 1, path: 1 });

treeNodeSchema.statics.buildPath = function buildPath(parentPath, name) {
  if (!parentPath || parentPath === '/') {
    return `/${name}`;
  }
  return `${parentPath}/${name}`;
};

export const TreeNode = mongoose.model('TreeNode', treeNodeSchema);
