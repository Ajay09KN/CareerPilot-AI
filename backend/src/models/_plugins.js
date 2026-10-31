import mongoose from 'mongoose';

// Global plugin: consistent JSON output ({ id } instead of { _id, __v }).
// Imported first by every model file so it is registered before models compile.
if (!mongoose.__careerpilotPlugins) {
  mongoose.__careerpilotPlugins = true;
  mongoose.plugin((schema) => {
    // Models that define their own toJSON (User hides password data, ResumeAnalysis hides resume text) keep it.
    if (schema.get('toJSON')) return;
    schema.set('toJSON', {
      virtuals: false,
      versionKey: false,
      transform: (_doc, ret) => {
        if (ret._id !== undefined) {
          ret.id = String(ret._id);
          delete ret._id;
        }
        return ret;
      },
    });
  });
}
