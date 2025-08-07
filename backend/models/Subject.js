import mongoose from 'mongoose';

const subjectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Subject name is required'],
    trim: true
  },
  code: {
    type: String,
    required: [true, 'Subject code is required'],
    unique: true,
    trim: true
  },
  type: {
    type: String,
    enum: ['theory', 'practical', 'both'],
    default: 'theory'
  },
  description: {
    type: String,
    trim: true
  },
  category: {
    type: String,
    enum: ['core', 'elective', 'language', 'skill', 'other'],
    required: true
  },
  credits: {
    type: Number,
    required: true,
    min: 0
  },
  weeklyClasses: {
    theory: {
      type: Number,
      default: 0
    },
    practical: {
      type: Number,
      default: 0
    }
  },
  syllabus: [{
    unit: {
      type: String,
      required: true
    },
    topics: [{
      title: String,
      description: String,
      duration: Number // in hours
    }]
  }],
  resources: [{
    title: String,
    type: {
      type: String,
      enum: ['book', 'website', 'video', 'document', 'other']
    },
    url: String,
    author: String,
    description: String,
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    uploadedAt: Date
  }],
  assignedTeachers: [{
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher'
    },
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class'
    },
    section: String,
    academicYear: String
  }],
  evaluationCriteria: {
    theory: {
      weightage: {
        type: Number,
        min: 0,
        max: 100
      },
      passingPercentage: {
        type: Number,
        min: 0,
        max: 100
      }
    },
    practical: {
      weightage: {
        type: Number,
        min: 0,
        max: 100
      },
      passingPercentage: {
        type: Number,
        min: 0,
        max: 100
      }
    },
    continuous: {
      weightage: {
        type: Number,
        min: 0,
        max: 100
      },
      components: [{
        name: String,
        weightage: Number
      }]
    }
  },
  applicableClasses: [{
    class: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class'
    },
    stream: String
  }],
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active'
  },
  schoolId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: true
  },
  metadata: {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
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
subjectSchema.index({ code: 1 });
subjectSchema.index({ name: 1 });
subjectSchema.index({ schoolId: 1 });
subjectSchema.index({ status: 1 });
subjectSchema.index({ 'assignedTeachers.teacherId': 1 });
subjectSchema.index({ 'applicableClasses.class': 1 });

// Virtual for getting assignments
subjectSchema.virtual('assignments', {
  ref: 'Assignment',
  localField: '_id',
  foreignField: 'subjectId',
  match: { status: 'active' }
});

// Virtual for getting total students
subjectSchema.virtual('totalStudents', {
  ref: 'Student',
  localField: 'applicableClasses.class',
  foreignField: 'classId',
  count: true,
  match: { status: 'active' }
});

// Method to check if subject has practical component
subjectSchema.methods.hasPractical = function() {
  return this.type === 'practical' || this.type === 'both';
};

// Method to get teacher assignments for current academic year
subjectSchema.methods.getCurrentTeachers = function(academicYear) {
  return this.assignedTeachers.filter(
    assignment => assignment.academicYear === academicYear
  );
};

// Method to calculate total teaching hours
subjectSchema.methods.calculateTotalHours = function() {
  return this.syllabus.reduce((total, unit) => {
    const unitHours = unit.topics.reduce((sum, topic) => sum + (topic.duration || 0), 0);
    return total + unitHours;
  }, 0);
};

// Middleware to validate weightages
subjectSchema.pre('save', function(next) {
  // Validate theory and practical weightage sum to 100
  const { theory, practical, continuous } = this.evaluationCriteria;
  const totalWeightage = 
    (theory?.weightage || 0) + 
    (practical?.weightage || 0) + 
    (continuous?.weightage || 0);

  if (totalWeightage !== 100) {
    next(new Error('Total weightage must equal 100'));
  }

  // Validate continuous assessment components
  if (continuous && continuous.components) {
    const componentsTotal = continuous.components.reduce(
      (sum, comp) => sum + comp.weightage, 
      0
    );
    if (componentsTotal !== 100) {
      next(new Error('Continuous assessment components must total 100'));
    }
  }

  next();
});

const Subject = mongoose.model('Subject', subjectSchema);
export default Subject; 