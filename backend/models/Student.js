import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema({
  admissionNumber: { type: String, unique: true },
  name: String,
  gender: { type: String, enum: ['male', 'female', 'other'] },
  dob: Date,
  bloodGroup: String,
  religion: String,
  caste: String,
  nationality: String,
  aadhaarNumber: String,
  admissionDate: Date,
  class: String,
  section: String,
  rollNumber: String,
  previousSchool: String,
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
    type: { type: String, enum: ['id_proof', 'birth_certificate', 'transfer_certificate', 'other'] },
    url: String,
    publicId: String,
    uploadedAt: Date,
    name: String,
    mimeType: String
  }],
  guardianInfo: {
    fatherName: String,
    fatherPhone: String,
    motherName: String,
    motherPhone: String,
    guardianName: String,
    guardianRelation: String,
    guardianPhone: String,
    guardianEmail: String
  },
  address: {
    line1: String,
    line2: String,
    city: String,
    state: String,
    pincode: String
  },
  parentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization' },
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School' },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.model('Student', studentSchema); 