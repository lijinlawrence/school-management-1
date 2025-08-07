import mongoose from 'mongoose';

const organizationSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, unique: true },
  phone: String,
  address: String,
  logoUrl: String,
  subdomain: String, // For SaaS URLs (e.g., abcschool.saasapp.com)
  plan: { type: String, enum: ['free', 'pro', 'enterprise'], default: 'free' },
  maxSchools: { type: Number, default: 1 }, // Limit control
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.model('Organization', organizationSchema); 