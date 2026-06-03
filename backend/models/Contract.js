import mongoose from 'mongoose';

const clauseSchema = mongoose.Schema({
  type: { type: String, required: true },
  text: { type: String, required: true },
  confidence: { type: Number },
  source: { type: String }
});

const riskSchema = mongoose.Schema({
  level: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'] },
  clause: { type: String },
  reason: { type: String },
  impact: { type: String },
  recommendation: { type: String },
  confidence: { type: Number },
  source: { type: String }
});

const contractSchema = mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User' },
    title: { type: String, required: true },
    filename: { type: String, required: true },
    fileUrl: { type: String }, // if uploaded to s3/cloud storage
    textContent: { type: String },
    status: { 
      type: String, 
      enum: ['Uploaded', 'Processing', 'Analyzed', 'Failed'],
      default: 'Uploaded'
    },
    clauses: [clauseSchema],
    risks: [riskSchema],
    missingClauses: [{ type: String }],
    summary: { type: String },
    riskScore: { type: Number, min: 0, max: 100 },
  },
  { timestamps: true }
);

const Contract = mongoose.model('Contract', contractSchema);
export default Contract;
