import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Event title is required'],
    trim: true
  },
  description: {
    type: String,
    required: [true, 'Event description is required']
  },
  start: {
    type: Date,
    required: [true, 'Event start date and time is required']
  },
  end: {
    type: Date,
    required: [true, 'Event end date and time is required']
  },
  allDay: {
    type: Boolean,
    default: false
  },
  category: {
    type: String,
    enum: ['academic', 'holiday', 'exam', 'sports', 'cultural', 'other'],
    required: true
  },
  color: {
    type: String,
    default: '#3788d8' // Default calendar color
  },
  location: {
    type: String
  },
  organizer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  visibility: {
    type: String,
    enum: ['public', 'private', 'specific'],
    default: 'public'
  },
  visibleTo: [{
    type: String,
    enum: ['students', 'teachers', 'parents', 'admin']
  }],
  targetAudience: {
    classes: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class'
    }],
    departments: [{
      type: String
    }],
    specific: [{
      role: {
        type: String,
        enum: ['student', 'teacher', 'parent', 'admin']
      },
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    }]
  },
  reminders: [{
    type: {
      type: String,
      enum: ['email', 'notification'],
      required: true
    },
    before: {
      type: Number, // minutes before event
      required: true
    }
  }],
  attachments: [{
    name: String,
    url: String,
    type: String
  }],
  recurring: {
    isRecurring: {
      type: Boolean,
      default: false
    },
    pattern: {
      type: String,
      enum: ['daily', 'weekly', 'monthly', 'yearly']
    },
    interval: Number, // every X days/weeks/months/years
    endDate: Date
  },
  status: {
    type: String,
    enum: ['scheduled', 'ongoing', 'completed', 'cancelled'],
    default: 'scheduled'
  },
  schoolId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: true
  },
  academicYear: {
    type: String,
    required: true
  },
  metadata: {
    lastModifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    lastModifiedAt: Date,
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for faster queries
eventSchema.index({ start: 1, end: 1 });
eventSchema.index({ schoolId: 1, academicYear: 1 });
eventSchema.index({ category: 1 });
eventSchema.index({ status: 1 });

// Middleware to validate dates
eventSchema.pre('save', function(next) {
  if (this.end < this.start) {
    next(new Error('Event end date must be after start date'));
  }
  if (this.recurring.isRecurring && this.recurring.endDate && this.recurring.endDate < this.end) {
    next(new Error('Recurring end date must be after event end date'));
  }
  next();
});

// Method to check if event is happening now
eventSchema.methods.isOngoing = function() {
  const now = new Date();
  return now >= this.start && now <= this.end;
};

// Method to check if event is upcoming
eventSchema.methods.isUpcoming = function() {
  return new Date() < this.start;
};

// Virtual for getting attendees
eventSchema.virtual('attendees', {
  ref: 'User',
  localField: 'targetAudience.specific.userId',
  foreignField: '_id'
});

const Event = mongoose.model('Event', eventSchema);
export default Event; 