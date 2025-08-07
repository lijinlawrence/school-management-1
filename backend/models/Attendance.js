import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema({
  date: {
    type: Date,
    required: [true, 'Date is required'],
    default: Date.now
  },
  studentId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Student',
    required: [true, 'Student ID is required']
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
  status: { 
    type: String, 
    enum: ['present', 'absent', 'leave'],
    required: [true, 'Status is required'],
    default: 'present'
  },
  markedBy: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User',
    required: [true, 'Marked by user is required']
  },
  remarks: {
    type: String,
    trim: true,
    maxlength: [500, 'Remarks cannot exceed 500 characters']
  },
  organizationId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Organization',
    required: [true, 'Organization ID is required']
  },
  schoolId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'School',
    required: [true, 'School ID is required']
  }
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for faster queries
attendanceSchema.index({ date: 1, studentId: 1 });
attendanceSchema.index({ date: 1, class: 1 });
attendanceSchema.index({ schoolId: 1, date: 1 });
attendanceSchema.index({ organizationId: 1 });

// Virtual to get student details
attendanceSchema.virtual('student', {
  ref: 'Student',
  localField: 'studentId',
  foreignField: '_id',
  justOne: true
});

// Method to check if student was present
attendanceSchema.methods.isPresent = function() {
  return this.status === 'present';
};

// Method to check if student was on leave
attendanceSchema.methods.isOnLeave = function() {
  return this.status === 'leave';
};

// Static method to get attendance stats for a class
attendanceSchema.statics.getClassStats = async function(classId, startDate, endDate) {
  const stats = await this.aggregate([
    {
      $match: {
        class: mongoose.Types.ObjectId(classId),
        date: { $gte: startDate, $lte: endDate }
      }
    },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 }
      }
    }
  ]);
  return stats;
};

// Static method to get student's attendance percentage
attendanceSchema.statics.getStudentAttendance = async function(studentId, startDate, endDate) {
  const totalDays = await this.countDocuments({
    studentId,
    date: { $gte: startDate, $lte: endDate }
  });

  const presentDays = await this.countDocuments({
    studentId,
    status: 'present',
    date: { $gte: startDate, $lte: endDate }
  });

  return totalDays ? (presentDays / totalDays) * 100 : 0;
};

const Attendance = mongoose.model('Attendance', attendanceSchema);
export default Attendance; 