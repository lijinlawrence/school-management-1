import mongoose from 'mongoose';

const transportSchema = new mongoose.Schema({
  vehicleNumber: {
    type: String,
    required: [true, 'Vehicle number is required'],
    unique: true,
    trim: true
  },
  vehicleType: {
    type: String,
    enum: ['bus', 'van', 'mini-bus', 'other'],
    required: true
  },
  capacity: {
    type: Number,
    required: [true, 'Vehicle capacity is required']
  },
  driverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Driver',
    required: true
  },
  insuranceDetails: {
    provider: String,
    policyNumber: String,
    validFrom: Date,
    validUntil: Date,
    documents: [{
      name: String,
      url: String,
      type: String,
      uploadedAt: Date
    }]
  },
  maintenanceSchedule: {
    lastMaintenanceDate: Date,
    nextMaintenanceDate: Date,
    maintenanceType: String,
    maintenanceNotes: String,
    serviceDueKm: Number,
    currentKm: Number
  },
  fuelType: {
    type: String,
    enum: ['diesel', 'petrol', 'cng', 'electric'],
    required: true
  },
  fuelLogs: [{
    date: Date,
    amount: Number, // Amount of fuel
    cost: Number,  // Cost of fuel
    odometer: Number, // Current odometer reading
    filledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }],
  gpsDeviceId: {
    type: String,
    unique: true,
    sparse: true // Allows null values to not conflict with uniqueness
  },
  gpsData: {
    lastLocation: {
      latitude: Number,
      longitude: Number,
      timestamp: Date
    },
    isActive: {
      type: Boolean,
      default: false
    }
  },
  documents: [{
    type: {
      type: String,
      enum: ['registration', 'insurance', 'permit', 'fitness', 'pollution', 'other']
    },
    number: String,
    validFrom: Date,
    validUntil: Date,
    url: String,
    uploadedAt: Date
  }],
  routes: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Route'
  }],
  status: {
    type: String,
    enum: ['active', 'maintenance', 'inactive', 'retired'],
    default: 'active'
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
transportSchema.index({ vehicleNumber: 1 });
transportSchema.index({ driverId: 1 });
transportSchema.index({ status: 1 });
transportSchema.index({ schoolId: 1 });
transportSchema.index({ gpsDeviceId: 1 });

// Virtual for getting current route
transportSchema.virtual('currentRoute', {
  ref: 'Route',
  localField: '_id',
  foreignField: 'vehicle',
  match: { status: 'active' },
  justOne: true
});

// Method to check maintenance status
transportSchema.methods.checkMaintenanceStatus = function() {
  const today = new Date();
  const nextMaintenance = new Date(this.maintenanceSchedule.nextMaintenanceDate);
  
  if (today > nextMaintenance) {
    return 'overdue';
  } else if (today > new Date(nextMaintenance.setDate(nextMaintenance.getDate() - 7))) {
    return 'due-soon';
  }
  return 'ok';
};

// Method to calculate fuel efficiency
transportSchema.methods.calculateFuelEfficiency = function() {
  if (!this.fuelLogs || this.fuelLogs.length < 2) return null;

  const recentLogs = this.fuelLogs.slice(-5); // Last 5 logs
  let totalEfficiency = 0;

  for (let i = 1; i < recentLogs.length; i++) {
    const distanceCovered = recentLogs[i].odometer - recentLogs[i-1].odometer;
    const fuelConsumed = recentLogs[i].amount;
    totalEfficiency += distanceCovered / fuelConsumed;
  }

  return totalEfficiency / (recentLogs.length - 1);
};

// Middleware to validate dates
transportSchema.pre('save', function(next) {
  if (this.insuranceDetails && this.insuranceDetails.validUntil < new Date()) {
    next(new Error('Insurance validity date must be in the future'));
  }
  next();
});

const Transport = mongoose.model('Transport', transportSchema);
export default Transport;  