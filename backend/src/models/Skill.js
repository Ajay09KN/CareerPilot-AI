import './_plugins.js';
import mongoose from 'mongoose';

const { Schema } = mongoose;

const skillSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    category: { type: String, default: 'Concept' },
    roles: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const Skill = mongoose.models.Skill || mongoose.model('Skill', skillSchema);
