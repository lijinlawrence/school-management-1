import mongoose from 'mongoose';

const schoolSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: [true, 'School name is required'],
    trim: true,
    maxlength: [100, 'School name cannot exceed 100 characters']
  },
  board: { 
    type: String, 
    enum: ['CBSE', 'ICSE', 'State Board', 'IB', 'Cambridge', 'Other'],
    required: [true, 'School board is required']
  },
  code: {
    type: String,
    required: [true, 'School code is required'],
    unique: true,
    trim: true,
    uppercase: true
  },
  logoUrl: {
    type: String,
    trim: true
  },
  contact: {
    email: {
      type: String,
      required: [true, 'Contact email is required'],
      trim: true,
      lowercase: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email']
    },
    phone: {
      type: String,
      required: [true, 'Contact phone is required'],
      trim: true,
      match: [/^[0-9]{10}$/, 'Please provide a valid 10-digit phone number']
    },
    alternatePhone: {
      type: String,
      trim: true,
      match: [/^[0-9]{10}$/, 'Please provide a valid 10-digit phone number']
    },
    website: {
      type: String,
      trim: true,
      match: [/^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([\/\w .-]*)*\/?$/, 'Please provide a valid URL']
    }
  },
  academicYear: {
    start: {
      type: Date,
      required: [true, 'Academic year start date is required']
    },
    end: {
      type: Date,
      required: [true, 'Academic year end date is required'],
      validate: {
        validator: function(value) {
          return value > this.academicYear.start;
        },
        message: 'Academic year end date must be after start date'
      }
    },
    admissionStart: Date,
    admissionEnd: Date,
    currentTerm: {
      type: String,
      enum: ['Term 1', 'Term 2', 'Term 3', 'Summer', 'Winter']
    }
  },
  address: {
    line1: {
      type: String,
      required: [true, 'Address line 1 is required'],
      trim: true
    },
    line2: {
      type: String,
      trim: true
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true
    },
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true
    },
    country: {
      type: String,
      required: [true, 'Country is required'],
      trim: true,
      default: 'India'
    },
    pincode: {
      type: String,
      required: [true, 'Pincode is required'],
      trim: true,
      match: [/^[0-9]{6}$/, 'Please provide a valid 6-digit pincode']
    },
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  facilities: [{
    type: {
      type: String,
      enum: ['library', 'laboratory', 'playground', 'auditorium', 'cafeteria', 'transport', 'hostel', 'other']
    },
    name: String,
    description: String,
    capacity: Number,
    isActive: {
      type: Boolean,
      default: true
    }
  }],
  timings: {
    openTime: String,
    closeTime: String,
    workingDays: [{
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    }],
    shifts: [{
      name: String,
      startTime: String,
      endTime: String
    }]
  },
  accreditation: [{
    type: {
      type: String,
      enum: ['NAAC', 'ISO', 'Other']
    },
    rating: String,
    validFrom: Date,
    validUntil: Date,
    certificateUrl: String
  }],
  stats: {
    totalStudents: {
      type: Number,
      default: 0
    },
    totalTeachers: {
      type: Number,
      default: 0
    },
    totalClasses: {
      type: Number,
      default: 0
    },
    studentTeacherRatio: {
      type: Number,
      default: 0
    }
  },
  settings: {
    attendanceModule: {
      type: Boolean,
      default: true
    },
    feeModule: {
      type: Boolean,
      default: true
    },
    transportModule: {
      type: Boolean,
      default: false
    },
    libraryModule: {
      type: Boolean,
      default: false
    },
    examModule: {
      type: Boolean,
      default: true
    },
    smsNotifications: {
      type: Boolean,
      default: false
    },
    emailNotifications: {
      type: Boolean,
      default: true
    }
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'suspended', 'closed'],
    default: 'active'
  },
  organizationId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Organization',
    required: [true, 'Organization ID is required']
  },
  metadata: {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    lastUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    lastUpdatedAt: Date
  }
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for faster queries
schoolSchema.index({ code: 1 }, { unique: true });
schoolSchema.index({ organizationId: 1 });
schoolSchema.index({ status: 1 });
schoolSchema.index({ 'address.city': 1, 'address.state': 1 });

// Virtual for getting all classes
schoolSchema.virtual('classes', {
  ref: 'Class',
  localField: '_id',
  foreignField: 'schoolId'
});

// Virtual for getting all teachers
schoolSchema.virtual('teachers', {
  ref: 'Teacher',
  localField: '_id',
  foreignField: 'schoolId'
});

// Virtual for getting all students
schoolSchema.virtual('students', {
  ref: 'Student',
  localField: '_id',
  foreignField: 'schoolId'
});

// Method to check if school is currently in session
schoolSchema.methods.isInSession = function() {
  const now = new Date();
  return now >= this.academicYear.start && now <= this.academicYear.end;
};

// Method to check if admissions are open
schoolSchema.methods.isAdmissionOpen = function() {
  const now = new Date();
  return this.academicYear.admissionStart && 
         this.academicYear.admissionEnd &&
         now >= this.academicYear.admissionStart && 
         now <= this.academicYear.admissionEnd;
};

// Method to get current academic term
schoolSchema.methods.getCurrentTerm = function() {
  return this.academicYear.currentTerm;
};

// Method to update school statistics
schoolSchema.methods.updateStats = async function() {
  const [students, teachers, classes] = await Promise.all([
    mongoose.model('Student').countDocuments({ schoolId: this._id, status: 'active' }),
    mongoose.model('Teacher').countDocuments({ schoolId: this._id, status: 'active' }),
    mongoose.model('Class').countDocuments({ schoolId: this._id, status: 'active' })
  ]);

  this.stats = {
    totalStudents: students,
    totalTeachers: teachers,
    totalClasses: classes,
    studentTeacherRatio: teachers ? (students / teachers).toFixed(2) : 0
  };

  return this.save();
};

// Static method to get schools by city
schoolSchema.statics.getSchoolsByCity = function(city) {
  return this.find({
    'address.city': new RegExp(city, 'i'),
    status: 'active'
  })
  .select('name board contact.email address');
};

// Static method to get active schools with their basic stats
schoolSchema.statics.getActiveSchoolsWithStats = function(organizationId) {
  return this.find({
    organizationId,
    status: 'active'
  })
  .select('name code stats')
  .sort('name');
};

// Middleware to format school code before saving
schoolSchema.pre('save', function(next) {
  if (this.isModified('code')) {
    this.code = this.code.toUpperCase().trim();
  }
  next();
});

const School = mongoose.model('School', schoolSchema);
export default School; 