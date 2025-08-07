import mongoose from 'mongoose';

const routeSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Route name is required'],
    trim: true
  },
  vehicle: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Transport',
    required: true
  },
  stops: [{
    name: {
      type: String,
      required: true
    },
    location: {
      latitude: Number,
      longitude: Number
    },
    sequence: {
      type: Number,
      required: true
    },
    arrivalTime: String, // 24-hour format "HH:mm"
    departureTime: String,
    students: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student'
    }]
  }],
  startTime: {
    type: String, // 24-hour format "HH:mm"
    required: true
  },
  estimatedDuration: {
    type: Number, // in minutes
    required: true
  },
  distance: {
    type: Number, // in kilometers
    required: true
  },
  type: {
    type: String,
    enum: ['pickup', 'drop'],
    required: true
  },
  daysOfWeek: [{
    type: String,
    enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  }],
  status: {
    type: String,
    enum: ['active', 'inactive', 'suspended'],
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
  },
  metadata: {
    lastUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    lastUpdatedAt: Date,
    notes: String
  },
  tracking: {
    isActive: {
      type: Boolean,
      default: false
    },
    currentLocation: {
      latitude: Number,
      longitude: Number,
      timestamp: Date,
      speed: Number
    },
    lastCompletedStop: {
      stopId: mongoose.Schema.Types.ObjectId,
      timestamp: Date
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for faster queries
routeSchema.index({ vehicle: 1 });
routeSchema.index({ schoolId: 1, academicYear: 1 });
routeSchema.index({ status: 1 });
routeSchema.index({ type: 1 });
routeSchema.index({ 'stops.students': 1 });

// Virtual for getting total students
routeSchema.virtual('totalStudents').get(function() {
  return this.stops.reduce((total, stop) => total + stop.students.length, 0);
});

// Virtual for getting active tracking data
routeSchema.virtual('activeTracking', {
  ref: 'RouteTracking',
  localField: '_id',
  foreignField: 'routeId',
  match: { isActive: true },
  justOne: true
});

// Method to check if a stop is completed
routeSchema.methods.isStopCompleted = function(stopId) {
  return this.tracking.lastCompletedStop &&
         this.tracking.lastCompletedStop.stopId.toString() === stopId.toString();
};

// Method to get next stop
routeSchema.methods.getNextStop = function() {
  if (!this.tracking.lastCompletedStop) {
    return this.stops[0];
  }

  const lastStopIndex = this.stops.findIndex(
    stop => stop._id.toString() === this.tracking.lastCompletedStop.stopId.toString()
  );

  return lastStopIndex < this.stops.length - 1 ? this.stops[lastStopIndex + 1] : null;
};

// Method to calculate estimated arrival times
routeSchema.methods.calculateEstimatedArrivals = function() {
  let currentTime = new Date(`2000-01-01T${this.startTime}`);
  
  return this.stops.map(stop => {
    const arrival = new Date(currentTime);
    currentTime.setMinutes(currentTime.getMinutes() + 
      (stop.sequence === 1 ? 0 : Math.round(this.estimatedDuration / this.stops.length)));
    
    return {
      stopId: stop._id,
      stopName: stop.name,
      estimatedArrival: arrival.toLocaleTimeString('en-US', { hour12: false })
    };
  });
};

// Middleware to validate stops
routeSchema.pre('save', function(next) {
  // Check if stops are in sequence
  const sequences = this.stops.map(stop => stop.sequence);
  const uniqueSequences = new Set(sequences);
  
  if (sequences.length !== uniqueSequences.size) {
    next(new Error('Stop sequences must be unique'));
  }

  // Validate time format
  const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
  if (!timeRegex.test(this.startTime)) {
    next(new Error('Invalid time format. Use HH:mm format'));
  }

  this.stops.forEach(stop => {
    if (stop.arrivalTime && !timeRegex.test(stop.arrivalTime)) {
      next(new Error('Invalid arrival time format. Use HH:mm format'));
    }
    if (stop.departureTime && !timeRegex.test(stop.departureTime)) {
      next(new Error('Invalid departure time format. Use HH:mm format'));
    }
  });

  next();
});

const Route = mongoose.model('Route', routeSchema);
export default Route; 