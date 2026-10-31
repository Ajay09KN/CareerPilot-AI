import './_plugins.js';
import mongoose from 'mongoose';

const { Schema } = mongoose;

const attemptSchema = new Schema(
  {
    answer: { type: String, required: true, maxlength: 8000 },
    score: { type: Number, min: 0, max: 100, required: true },
    verdict: { type: String, default: '' },
    feedback: { type: String, default: '' },
    strengths: { type: [String], default: [] },
    improvements: { type: [String], default: [] },
    improvedAnswer: { type: String, default: '' },
    conceptExplanation: { type: String, default: '' },
    submittedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const questionSchema = new Schema(
  {
    qid: { type: String, required: true },
    type: { type: String, enum: ['technical', 'conceptual', 'behavioral', 'coding'], required: true },
    topic: { type: String, required: true },
    prompt: { type: String, required: true },
    hints: { type: [String], default: [] },
    testCases: {
      type: [new Schema({ input: String, expectedOutput: String, note: String }, { _id: false })],
      default: [],
    },
    // What a strong answer should cover. Used for AI evaluation; stripped from client responses until answered.
    rubric: { type: [String], default: [] },
    attempts: { type: [attemptSchema], default: [] },
  },
  { _id: false }
);

const sessionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, required: true },
    roleId: { type: String },
    difficulty: { type: String, enum: ['beginner', 'intermediate', 'advanced'], required: true },
    status: { type: String, enum: ['in_progress', 'completed'], default: 'in_progress' },
    questions: { type: [questionSchema], default: [] },
    overallScore: { type: Number, min: 0, max: 100 },
    topicScores: {
      type: [new Schema({ topic: String, avgScore: Number, count: Number }, { _id: false })],
      default: [],
    },
    weakTopics: { type: [String], default: [] },
    finishedAt: Date,
  },
  { timestamps: true }
);
sessionSchema.index({ user: 1, createdAt: -1 });

export const InterviewSession =
  mongoose.models.InterviewSession || mongoose.model('InterviewSession', sessionSchema);
