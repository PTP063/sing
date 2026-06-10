import mongoose from 'mongoose';

export const PERMISSION_ROLES = Object.freeze({
  READ: 'read',
  WRITE: 'write',
  ADMIN: 'admin',
});

const permissionSchema = new mongoose.Schema(
  {
    containerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Container',
      required: true,
      index: true,
    },
    componentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TreeNode',
      default: null,
    },
    componentPath: { type: String, default: null },
    principalId: { type: String, required: true, index: true },
    role: {
      type: String,
      enum: Object.values(PERMISSION_ROLES),
      required: true,
    },
    grantedBy: { type: String, required: true },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

permissionSchema.index({ containerId: 1, principalId: 1, componentId: 1 });
permissionSchema.index({ containerId: 1, principalId: 1, componentPath: 1 });
permissionSchema.index({ principalId: 1, role: 1 });

export const Permission = mongoose.model('Permission', permissionSchema);
