import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, required: true, unique: true },
  password: String,
  mobile: String,
  profileImage: {
    url: String,
    publicId: String, // For cloud storage (e.g., Cloudinary) reference
    uploadedAt: Date
  },
  role: {
    type: String,
    enum: ['superadmin', 'orgadmin', 'schooladmin', 'teacher', 'parent', 'student']
  },
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization' },
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School' },
  isActive: { type: Boolean, default: true },
  lastLogin: Date
}, { timestamps: true });

// Add password hashing middleware here later

export default mongoose.model('User', userSchema); 