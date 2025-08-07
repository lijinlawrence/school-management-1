import mongoose from 'mongoose';

const feePlanSchema = new mongoose.Schema({
  name: String,
  class: String,
  section: String,
  feeHeads: [{
    head: String, // Tuition, Transport, etc.
    amount: Number
  }],
  frequency: { type: String, enum: ['monthly', 'term', 'yearly'] },
  applicableFrom: Date,
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization' },
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School' }
}, { timestamps: true });

export default mongoose.model('FeePlan', feePlanSchema); 