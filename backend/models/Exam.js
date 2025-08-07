import mongoose from 'mongoose';

const examSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Exam name is required'],
    trim: true
  },
  term: {
    type: String,
    required: [true, 'Term is required'],
    enum: ['Term 1', 'Term 2', 'Midterm', 'Final', 'Unit Test', 'Other'],
    trim: true
  },
  class: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class',
    required: [true, 'Class is required']
  },
  section: {
    type: String,
    required: [true, 'Section is required'],
    trim: true,
    uppercase: true
  },
  startDate: {
    type: Date,
    required: [true, 'Start date is required']
  },
  endDate: {
    type: Date,
    required: [true, 'End date is required'],
    validate: {
      validator: function(value) {
        return value >= this.startDate;
      },
      message: 'End date must be after or equal to start date'
    }
  },
  subjects: [{
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: [true, 'Subject reference is required']
    },
    name: {
      type: String,
      required: [true, 'Subject name is required'],
      trim: true
    },
    examDate: {
      type: Date,
      required: [true, 'Exam date is required'],
      validate: {
        validator: function(value) {
          return value >= this.parent().startDate && value <= this.parent().endDate;
        },
        message: 'Subject exam date must be within exam start and end dates'
      }
    },
    duration: {
      type: Number,
      required: [true, 'Exam duration is required'],
      min: [0, 'Duration cannot be negative']
    },
    maxMarks: {
      type: Number,
      required: [true, 'Maximum marks is required'],
      min: [0, 'Maximum marks cannot be negative']
    },
    minMarks: {
      type: Number,
      required: [true, 'Minimum marks is required'],
      min: [0, 'Minimum marks cannot be negative'],
      validate: {
        validator: function(value) {
          return value <= this.maxMarks;
        },
        message: 'Minimum marks cannot be greater than maximum marks'
      }
    },
    weightage: {
      type: Number,
      required: [true, 'Weightage is required'],
      min: [0, 'Weightage cannot be negative'],
      max: [100, 'Weightage cannot exceed 100']
    },
    venue: {
      type: String,
      required: [true, 'Venue is required'],
      trim: true
    },
    invigilators: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher'
    }]
  }],
  status: {
    type: String,
    enum: ['draft', 'published', 'ongoing', 'completed', 'cancelled'],
    default: 'draft'
  },
  resultPublished: {
    type: Boolean,
    default: false
  },
  resultPublishDate: Date,
  organizationId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Organization',
    required: [true, 'Organization ID is required']
  },
  schoolId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'School',
    required: [true, 'School ID is required']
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
examSchema.index({ schoolId: 1, term: 1 });
examSchema.index({ class: 1, section: 1 });
examSchema.index({ startDate: 1, endDate: 1 });
examSchema.index({ status: 1 });
examSchema.index({ 'subjects.subject': 1 });

// Virtual for getting exam results
examSchema.virtual('results', {
  ref: 'ExamResult',
  localField: '_id',
  foreignField: 'examId'
});

// Virtual for calculating total maximum marks
examSchema.virtual('totalMaxMarks').get(function() {
  return this.subjects.reduce((total, subject) => total + subject.maxMarks, 0);
});

// Method to check if exam is ongoing
examSchema.methods.isOngoing = function() {
  const now = new Date();
  return now >= this.startDate && now <= this.endDate;
};

// Method to check if a specific subject exam is scheduled for today
examSchema.methods.getTodaySubject = function() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return this.subjects.find(subject => {
    const examDate = new Date(subject.examDate);
    examDate.setHours(0, 0, 0, 0);
    return examDate.getTime() === today.getTime();
  });
};

// Method to get upcoming subjects
examSchema.methods.getUpcomingSubjects = function() {
  const now = new Date();
  return this.subjects
    .filter(subject => subject.examDate > now)
    .sort((a, b) => a.examDate - b.examDate);
};

// Static method to get exams by date range
examSchema.statics.getExamsByDateRange = async function(startDate, endDate, schoolId) {
  return this.find({
    schoolId,
    $or: [
      { startDate: { $gte: startDate, $lte: endDate } },
      { endDate: { $gte: startDate, $lte: endDate } }
    ]
  }).populate('subjects.subject', 'name code');
};

// Static method to get class exam schedule
examSchema.statics.getClassSchedule = async function(classId, term) {
  return this.find({
    class: classId,
    term,
    status: { $in: ['published', 'ongoing'] }
  })
  .select('name subjects.name subjects.examDate subjects.duration subjects.venue')
  .sort('subjects.examDate');
};

// Middleware to validate subjects array
examSchema.pre('save', function(next) {
  // Check if at least one subject exists
  if (!this.subjects.length) {
    next(new Error('At least one subject is required'));
  }

  // Validate total weightage equals 100
  const totalWeightage = this.subjects.reduce(
    (sum, subject) => sum + subject.weightage, 
    0
  );
  if (totalWeightage !== 100) {
    next(new Error('Total weightage of all subjects must equal 100'));
  }

  next();
});

const Exam = mongoose.model('Exam', examSchema);
export default Exam; 