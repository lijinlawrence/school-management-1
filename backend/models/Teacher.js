import mongoose from 'mongoose';

const teacherSchema = new mongoose.Schema({
  name: String,
  email: String,
  phone: String,
  gender: String,
  dob: Date,
  doj: Date,
  qualification: String,
  experience: String,
  address: String,
  subjects: [String],
  assignedClasses: [{
    class: String,
    section: String
  }],
  profileImage: {
    url: String,
    publicId: String, // For cloud storage (e.g., Cloudinary) reference
    uploadedAt: Date,
    thumbnail: String, // Thumbnail URL for faster loading
    metadata: {
      size: Number,
      format: String,
      dimensions: {
        width: Number,
        height: Number
      }
    }
  },
  documents: [{
    type: { type: String, enum: ['id_proof', 'qualification', 'experience_certificate', 'other'] },
    url: String,
    publicId: String,
    uploadedAt: Date,
    name: String,
    mimeType: String
  }],
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization' },
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School' },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.model('Teacher', teacherSchema); 