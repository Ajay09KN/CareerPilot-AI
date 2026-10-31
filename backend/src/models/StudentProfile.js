import './_plugins.js';
import mongoose from 'mongoose';

const { Schema } = mongoose;

export const EDUCATION_LEVELS = ['high-school', 'diploma', 'bachelors', 'masters', 'phd', 'bootcamp', 'self-taught', 'other'];
export const EXPERIENCE_LEVELS = ['beginner', 'intermediate', 'advanced'];
export const LEARNING_STYLES = ['visual', 'reading', 'hands-on', 'video', 'mixed'];
export const SKILL_LEVELS = ['beginner', 'intermediate', 'advanced'];

const skillSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    level: { type: String, enum: SKILL_LEVELS, default: 'beginner' },
  },
  { _id: false }
);

const profileSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    fullName: { type: String, trim: true, maxlength: 80 },
    educationLevel: { type: String, enum: [...EDUCATION_LEVELS, ''], default: '' },
    degree: { type: String, trim: true, maxlength: 120 },
    branch: { type: String, trim: true, maxlength: 120 },
    academicYear: { type: String, trim: true, maxlength: 40 },
    // Skills are SELF-REPORTED. Verified signals come from interview assessments (see skill gap service).
    skills: { type: [skillSchema], default: [] },
    experienceLevel: { type: String, enum: EXPERIENCE_LEVELS, default: 'beginner' },
    careerInterests: { type: [String], default: [] },
    targetRole: { type: String, trim: true, maxlength: 80 },
    targetRoleId: { type: String, trim: true, maxlength: 40 },
    learningStyle: { type: String, enum: LEARNING_STYLES, default: 'mixed' },
    studyHoursPerWeek: { type: Number, min: 1, max: 80, default: 8 },
    preferredDurationWeeks: { type: Number, min: 2, max: 156 },
    completedProjects: {
      type: [
        new Schema(
          {
            title: { type: String, required: true, trim: true, maxlength: 120 },
            description: { type: String, trim: true, maxlength: 800 },
            technologies: { type: [String], default: [] },
            url: { type: String, trim: true, maxlength: 300 },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    experience: {
      type: [
        new Schema(
          {
            type: { type: String, enum: ['internship', 'job', 'freelance', 'volunteer', 'other'], default: 'internship' },
            title: { type: String, required: true, trim: true, maxlength: 120 },
            organization: { type: String, trim: true, maxlength: 120 },
            description: { type: String, trim: true, maxlength: 800 },
            durationMonths: { type: Number, min: 0, max: 240 },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    careerGoals: { type: String, trim: true, maxlength: 1500 },
    additionalInfo: { type: String, trim: true, maxlength: 1500 },
  },
  { timestamps: true }
);

export const StudentProfile = mongoose.models.StudentProfile || mongoose.model('StudentProfile', profileSchema);
