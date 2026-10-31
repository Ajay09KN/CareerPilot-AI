import { User } from './User.js';
import { StudentProfile } from './StudentProfile.js';
import { UserPreferences } from './UserPreferences.js';
import { Skill } from './Skill.js';
import { Resource, ResourceBookmark } from './Resource.js';
import { CareerRecommendation } from './CareerRecommendation.js';
import { Roadmap, RoadmapTask } from './Roadmap.js';
import { Project } from './Project.js';
import { InterviewSession } from './InterviewSession.js';
import { ResumeAnalysis } from './ResumeAnalysis.js';
import { JobAnalysis } from './JobAnalysis.js';
import { SkillGapReport } from './SkillGapReport.js';
import { SavedRecommendation } from './SavedRecommendation.js';
import { Conversation } from './Conversation.js';
import { Notification } from './Notification.js';
import { Suggestion } from './Suggestion.js';
import { ProgressRecord, Achievement } from './ProgressRecord.js';

export {
  User, StudentProfile, UserPreferences, Skill, Resource, ResourceBookmark, CareerRecommendation,
  Roadmap, RoadmapTask, Project, InterviewSession, ResumeAnalysis, JobAnalysis, SkillGapReport,
  SavedRecommendation, Conversation, Notification, Suggestion, ProgressRecord, Achievement,
};

/** Every collection that stores per-user data (all keyed by a `user` field). Used for account deletion. */
export const USER_OWNED_MODELS = [
  StudentProfile, UserPreferences, ResourceBookmark, CareerRecommendation, Roadmap, RoadmapTask, Project,
  InterviewSession, ResumeAnalysis, JobAnalysis, SkillGapReport, SavedRecommendation, Conversation,
  Notification, Suggestion, ProgressRecord, Achievement,
];
