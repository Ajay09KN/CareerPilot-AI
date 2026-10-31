import './_plugins.js';
import mongoose from 'mongoose';

const { Schema } = mongoose;

export const TASK_TYPES = ['learn', 'practice', 'project', 'assessment', 'review'];

const roadmapSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    role: { type: String, required: true, trim: true, maxlength: 80 },
    roleId: { type: String, trim: true, maxlength: 40 },
    summary: { type: String, default: '' },
    status: { type: String, enum: ['active', 'paused', 'completed', 'archived'], default: 'active' },
    totalWeeks: { type: Number, default: 0 },
    stages: {
      type: [
        new Schema(
          {
            name: { type: String, required: true },
            objective: { type: String, default: '' },
            order: { type: Number, default: 0 },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    milestones: {
      type: [
        new Schema(
          {
            title: { type: String, required: true },
            description: { type: String, default: '' },
            afterWeek: { type: Number, default: 0 },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    careerRecommendation: { type: Schema.Types.ObjectId, ref: 'CareerRecommendation' },
    // Cached counters so list views do not need to aggregate tasks.
    stats: {
      totalTasks: { type: Number, default: 0 },
      doneTasks: { type: Number, default: 0 },
      totalHours: { type: Number, default: 0 },
      doneHours: { type: Number, default: 0 },
    },
    generation: {
      version: { type: Number, default: 1 },
      mode: { type: String, default: 'new' },
      provider: String,
      model: String,
      notes: String,
    },
    startedAt: { type: Date, default: Date.now },
    pausedAt: { type: Date },
    completedAt: { type: Date },
  },
  { timestamps: true }
);
roadmapSchema.index({ user: 1, status: 1, updatedAt: -1 });

const resourceRef = new Schema(
  {
    key: String,
    title: { type: String, required: true },
    url: { type: String, required: true },
    source: { type: String, enum: ['catalog', 'user'], default: 'catalog' },
    resource: { type: Schema.Types.ObjectId, ref: 'Resource' },
  },
  { _id: false }
);

const taskSchema = new Schema(
  {
    roadmap: { type: Schema.Types.ObjectId, ref: 'Roadmap', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    stage: { type: String, required: true },
    stageOrder: { type: Number, default: 0 },
    week: { type: Number, default: 1 },
    weekTitle: { type: String, default: '' },
    moduleTitle: { type: String, default: '' },
    moduleObjective: { type: String, default: '' },
    topic: { type: String, default: '' },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '' },
    type: { type: String, enum: TASK_TYPES, default: 'learn' },
    estimatedHours: { type: Number, default: 1, min: 0, max: 80 },
    order: { type: Number, default: 0 },
    skills: { type: [String], default: [] },
    resources: { type: [resourceRef], default: [] },
    status: { type: String, enum: ['todo', 'in_progress', 'done'], default: 'todo' },
    completedAt: { type: Date },
    minutesSpent: { type: Number, default: 0 },
    struggleCount: { type: Number, default: 0 },
    struggleNotes: {
      type: [new Schema({ note: String, at: { type: Date, default: Date.now } }, { _id: false })],
      default: [],
    },
    addedBy: { type: String, enum: ['ai', 'adaptation', 'carried_over', 'user'], default: 'ai' },
  },
  { timestamps: true }
);
taskSchema.index({ roadmap: 1, order: 1 });
taskSchema.index({ user: 1, status: 1 });
taskSchema.index({ user: 1, completedAt: -1 });

export const Roadmap = mongoose.models.Roadmap || mongoose.model('Roadmap', roadmapSchema);
export const RoadmapTask = mongoose.models.RoadmapTask || mongoose.model('RoadmapTask', taskSchema);
