import mongoose from 'mongoose';

const classSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Class name is required'],
    trim: true
  },
  section: {
    type: String,
    required: [true, 'Section is required'],
    trim: true
  },
  academicYear: {
    type: String,
    required: [true, 'Academic year is required']
  },
  classTeacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Teacher',
    required: [true, 'Class teacher is required']
  },
  subjects: [{
    name: {
      type: String,
      required: true
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher',
      required: true
    },
    code: {
      type: String,
      required: true
    }
  }],
  schedule: {
    startTime: {
      type: String,
      required: [true, 'Class start time is required']
    },
    endTime: {
      type: String,
      required: [true, 'Class end time is required']
    },
    breakTime: {
      type: String,
      required: true
    },
    periodsPerDay: {
      type: Number,
      required: true,
      default: 8
    }
  },
  maxStudents: {
    type: Number,
    required: [true, 'Maximum students capacity is required']
  },
  currentStudents: {
    type: Number,
    default: 0
  },
  schoolId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: true
  },
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for getting students in the class
classSchema.virtual('students', {
  ref: 'Student',
  localField: '_id',
  foreignField: 'classId'
});

// Virtual for getting timetable
classSchema.virtual('timetable', {
  ref: 'Timetable',
  localField: '_id',
  foreignField: 'classId',
  match: { status: 'active' }
});

// Middleware to prevent deletion if class has students
classSchema.pre('remove', async function(next) {
  const studentCount = await mongoose.model('Student').countDocuments({ classId: this._id });
  if (studentCount > 0) {
    next(new Error('Cannot delete class with existing students'));
  }
  next();
});

const Class = mongoose.model('Class', classSchema);
export default Class; 