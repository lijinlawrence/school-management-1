import mongoose from 'mongoose';

const homeworkSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: String,
  subject: { type: String, required: true },
  class: { type: String, required: true },
  section: { type: String, required: true },
  dueDate: Date,
  files: [String], // URLs to uploaded files (PDF, docs)
  assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher' },
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School' },
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization' }
}, { timestamps: true });

export default mongoose.model('Homework', homeworkSchema); 