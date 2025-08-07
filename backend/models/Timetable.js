import mongoose from 'mongoose';

const timetableSchema = new mongoose.Schema({
  class: { type: String, required: true },
  section: { type: String, required: true },
  schedule: [{
    day: { type: String, enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] },
    periods: [{
      periodNumber: Number,
      subject: String,
      teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher' },
      startTime: String,
      endTime: String
    }]
  }],
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School' },
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization' }
}, { timestamps: true });

export default mongoose.model('Timetable', timetableSchema); 