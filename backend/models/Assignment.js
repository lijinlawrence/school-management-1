import mongoose from 'mongoose';

const assignmentSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Assignment title is required'],
    trim: true
  },
  description: {
    type: String,
    required: [true, 'Assignment description is required']
  },
  classId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class',
    required: true
  },
  subjectId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: true
  },
  teacherId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Teacher',
    required: true
  },
  dueDate: {
    type: Date,
    required: [true, 'Due date is required']
  },
  maxMarks: {
    type: Number,
    required: [true, 'Maximum marks is required']
  },
  assignmentType: {
    type: String,
    enum: ['homework', 'project', 'quiz', 'practical', 'other'],
    default: 'homework'
  },
  attachments: [{
    name: String,
    url: String,
    type: String, // file type/extension
    size: Number, // in bytes
    uploadedAt: Date
  }],
  submissions: [{
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student'
    },
    content: String,
    attachments: [{
      name: String,
      url: String,
      type: String,
      size: Number,
      uploadedAt: Date
    }],
    submittedAt: Date,
    score: Number,
    feedback: String,
    gradedAt: Date,
    gradedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher'
    },
    status: {
      type: String,
      enum: ['submitted', 'late', 'graded', 'returned'],
      default: 'submitted'
    }
  }],
  status: {
    type: String,
    enum: ['active', 'completed', 'archived'],
    default: 'active'
  },
  schoolId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: true
  },
  academicYear: {
    type: String,
    required: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for faster queries
assignmentSchema.index({ classId: 1, subjectId: 1 });
assignmentSchema.index({ teacherId: 1 });
assignmentSchema.index({ dueDate: 1 });
assignmentSchema.index({ status: 1 });
assignmentSchema.index({ schoolId: 1, academicYear: 1 });

// Virtual for getting class details
assignmentSchema.virtual('class', {
  ref: 'Class',
  localField: 'classId',
  foreignField: '_id',
  justOne: true
});

// Virtual for getting subject details
assignmentSchema.virtual('subject', {
  ref: 'Subject',
  localField: 'subjectId',
  foreignField: '_id',
  justOne: true
});

// Method to check if assignment is overdue
assignmentSchema.methods.isOverdue = function() {
  return new Date() > this.dueDate;
};

// Method to get submission statistics
assignmentSchema.methods.getSubmissionStats = function() {
  const totalSubmissions = this.submissions.length;
  const gradedSubmissions = this.submissions.filter(s => s.status === 'graded').length;
  const lateSubmissions = this.submissions.filter(s => s.status === 'late').length;
  
  const scores = this.submissions.filter(s => s.score != null).map(s => s.score);
  const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b) / scores.length : 0;
  
  return {
    totalSubmissions,
    gradedSubmissions,
    lateSubmissions,
    avgScore,
    highestScore: Math.max(...scores, 0),
    lowestScore: scores.length > 0 ? Math.min(...scores) : 0
  };
};

// Middleware to validate dates
assignmentSchema.pre('save', function(next) {
  if (this.dueDate < new Date()) {
    next(new Error('Due date must be in the future'));
  }
  next();
});

const Assignment = mongoose.model('Assignment', assignmentSchema);
export default Assignment; 