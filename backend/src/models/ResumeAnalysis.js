import './_plugins.js';
import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Stores resume AND portfolio analyses (kind). The original PDF is never written to disk or stored;
 * only the extracted text (hidden from API responses, `select: false`) so the user can re-run
 * the analysis for another role. Deleting an analysis or the account removes that text.
 */
const resumeSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: ['resume', 'portfolio'], default: 'resume' },
    role: { type: String, required: true },
    roleId: { type: String },
    fileName: { type: String, maxlength: 200 },
    fileSize: Number,
    text: { type: String, select: false },
    textChars: Number,
    portfolioUrl: { type: String, maxlength: 400 },
    fetchStatus: {
      status: { type: String, enum: ['ok', 'unreachable', 'blocked', 'not_applicable'], default: 'not_applicable' },
      httpStatus: Number,
      note: String,
    },
    score: { type: Number, min: 0, max: 100 },
    analysis: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);
resumeSchema.index({ user: 1, kind: 1, createdAt: -1 });
// Private resume text must never leave the server in an API response.
resumeSchema.set('toJSON', {
  versionKey: false,
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.text;
    return ret;
  },
});

export const ResumeAnalysis = mongoose.models.ResumeAnalysis || mongoose.model('ResumeAnalysis', resumeSchema);
