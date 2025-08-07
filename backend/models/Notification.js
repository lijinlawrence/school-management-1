import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  title: { type: String, required: true },
  message: { type: String, required: true },
  targetRoles: [String], // ['student', 'teacher', 'parent']
  targetClass: String,   // Optional targeting
  targetSection: String,
  recipientUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // optional
  sentBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  deliveryModes: [String], // ['email', 'push', 'sms', 'in-app']
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // Track who read
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School' },
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization' }
}, { timestamps: true });

export default mongoose.model('Notification', notificationSchema); 