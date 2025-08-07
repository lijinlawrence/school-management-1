import mongoose from 'mongoose';

const driverSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true
  },
  phoneNumber: {
    type: String,
    required: [true, 'Phone number is required'],
    unique: true
  },
  alternatePhone: String,
  email: {
    type: String,
    trim: true,
    lowercase: true
  },
  address: {
    line1: String,
    line2: String,
    city: String,
    state: String,
    pincode: String,
    country: String
  },
  licenseNumber: {
    type: String,
    required: [true, 'License number is required'],
    unique: true
  },
  licenseType: {
    type: String,
    required: true
  },
  licenseExpiry: {
    type: Date,
    required: true
  },
  experience: {
    type: Number, // in years
    required: true
  },
  dateOfBirth: {
    type: Date,
    required: true
  },
  bloodGroup: String,
  emergencyContact: {
    name: String,
    relationship: String,
    phone: String
  },
  documents: [{
    type: {
      type: String,
      enum: ['license', 'aadhar', 'police_verification', 'medical', 'other'],
      required: true
    },
    number: String,
    validFrom: Date,
    validUntil: Date,
    url: String,
    verifiedAt: Date,
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }],
  assignedVehicle: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Transport'
  },
  status: {
    type: String,
    enum: ['active', 'on_leave', 'inactive', 'terminated'],
    default: 'active'
  },
  attendance: [{
    date: Date,
    status: {
      type: String,
      enum: ['present', 'absent', 'leave', 'half_day']
    },
    remarks: String
  }],
  leaves: [{
    from: Date,
    to: Date,
    reason: String,
    type: {
      type: String,
      enum: ['sick', 'casual', 'emergency', 'other']
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending'
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    approvedAt: Date
  }],
  salary: {
    amount: Number,
    paymentMode: String,
    bankDetails: {
      accountNumber: String,
      bankName: String,
      ifscCode: String,
      accountHolderName: String
    }
  },
  profileImage: {
    url: String,
    publicId: String,
    uploadedAt: Date
  },
  schoolId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for faster queries
driverSchema.index({ phoneNumber: 1 });
driverSchema.index({ licenseNumber: 1 });
driverSchema.index({ status: 1 });
driverSchema.index({ schoolId: 1 });
driverSchema.index({ assignedVehicle: 1 });

// Virtual for getting full name
driverSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual for getting assigned routes
driverSchema.virtual('routes', {
  ref: 'Route',
  localField: 'assignedVehicle',
  foreignField: 'vehicle',
  match: { status: 'active' }
});

// Method to check if license is expiring soon
driverSchema.methods.isLicenseExpiringSoon = function(days = 30) {
  const today = new Date();
  const daysUntilExpiry = Math.ceil(
    (this.licenseExpiry - today) / (1000 * 60 * 60 * 24)
  );
  return daysUntilExpiry <= days;
};

// Method to check if any document is expiring soon
driverSchema.methods.getExpiringDocuments = function(days = 30) {
  const today = new Date();
  return this.documents.filter(doc => {
    if (!doc.validUntil) return false;
    const daysUntilExpiry = Math.ceil(
      (doc.validUntil - today) / (1000 * 60 * 60 * 24)
    );
    return daysUntilExpiry <= days;
  });
};

// Method to calculate attendance percentage
driverSchema.methods.calculateAttendance = function(month, year) {
  const attendanceRecords = this.attendance.filter(record => {
    const recordDate = new Date(record.date);
    return recordDate.getMonth() === month && recordDate.getFullYear() === year;
  });

  if (attendanceRecords.length === 0) return 0;

  const presentDays = attendanceRecords.filter(
    record => record.status === 'present' || record.status === 'half_day'
  ).length;

  return (presentDays / attendanceRecords.length) * 100;
};

// Middleware to validate dates
driverSchema.pre('save', function(next) {
  const today = new Date();

  // Check license expiry
  if (this.licenseExpiry < today) {
    next(new Error('License has expired'));
  }

  // Check document validity
  this.documents.forEach(doc => {
    if (doc.validUntil && doc.validUntil < today) {
      next(new Error(`Document ${doc.type} has expired`));
    }
  });

  // Validate age (minimum 21 years)
  const age = Math.floor(
    (today - this.dateOfBirth) / (1000 * 60 * 60 * 24 * 365.25)
  );
  if (age < 21) {
    next(new Error('Driver must be at least 21 years old'));
  }

  next();
});

const Driver = mongoose.model('Driver', driverSchema);
export default Driver; 