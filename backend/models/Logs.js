import mongoose from 'mongoose';

const auditLogSchema = mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    action: { type: String, required: true },
    details: { type: String },
    ipAddress: { type: String },
    resourceId: { type: String }
  },
  { timestamps: true }
);

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);

const systemMetricsSchema = mongoose.Schema(
  {
    model: { type: String },
    latency: { type: Number }, // in ms
    tokens: { type: Number },
    cost: { type: Number },
    success: { type: Boolean },
    routeFallback: { type: Boolean, default: false }
  },
  { timestamps: true }
);

export const SystemMetrics = mongoose.model('SystemMetrics', systemMetricsSchema);
