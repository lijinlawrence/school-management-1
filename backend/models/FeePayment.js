import mongoose from 'mongoose';

const feePaymentSchema = new mongoose.Schema({
  studentId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Student',
    required: [true, 'Student ID is required']
  },
  feePlanId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'FeePlan',
    required: [true, 'Fee Plan ID is required']
  },
  paymentDate: {
    type: Date,
    required: [true, 'Payment date is required'],
    default: Date.now
  },
  dueDate: {
    type: Date,
    required: [true, 'Due date is required']
  },
  paidAmount: {
    type: Number,
    required: [true, 'Paid amount is required'],
    min: [0, 'Paid amount cannot be negative']
  },
  dueAmount: {
    type: Number,
    required: [true, 'Due amount is required'],
    min: [0, 'Due amount cannot be negative']
  },
  mode: { 
    type: String, 
    enum: ['cash', 'card', 'upi', 'bank', 'online'],
    required: [true, 'Payment mode is required']
  },
  transactionId: {
    type: String,
    trim: true,
    validate: {
      validator: function(value) {
        // Transaction ID is required for all modes except cash
        return this.mode === 'cash' || (value && value.length > 0);
      },
      message: 'Transaction ID is required for non-cash payments'
    }
  },
  status: { 
    type: String, 
    enum: ['paid', 'pending', 'failed', 'refunded', 'partially_paid'],
    default: 'pending'
  },
  paymentDetails: {
    bankName: String,
    accountNumber: String,
    chequeNumber: String,
    upiId: String,
    cardLast4: String,
    paymentGateway: String
  },
  feeBreakdown: [{
    feeType: {
      type: String,
      required: true,
      enum: ['tuition', 'transport', 'library', 'laboratory', 'sports', 'examination', 'other']
    },
    amount: {
      type: Number,
      required: true,
      min: 0
    },
    period: {
      type: String,
      required: true,
      enum: ['monthly', 'quarterly', 'half-yearly', 'yearly', 'one-time']
    },
    month: {
      type: String,
      enum: ['january', 'february', 'march', 'april', 'may', 'june', 
             'july', 'august', 'september', 'october', 'november', 'december']
    },
    year: Number
  }],
  discounts: [{
    type: {
      type: String,
      required: true,
      enum: ['early_bird', 'sibling', 'merit', 'other']
    },
    amount: {
      type: Number,
      required: true,
      min: 0
    },
    description: String
  }],
  remarks: {
    type: String,
    trim: true,
    maxlength: [500, 'Remarks cannot exceed 500 characters']
  },
  receiptUrl: {
    type: String,
    trim: true
  },
  receiptNumber: {
    type: String,
    required: true,
    unique: true
  },
  cancelledAt: Date,
  cancelledBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  cancelReason: String,
  refundDetails: {
    amount: Number,
    date: Date,
    transactionId: String,
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    remarks: String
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
    lastUpdatedAt: Date,
    ip: String,
    userAgent: String
  }
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for faster queries
feePaymentSchema.index({ studentId: 1, paymentDate: -1 });
feePaymentSchema.index({ feePlanId: 1 });
feePaymentSchema.index({ status: 1 });
feePaymentSchema.index({ receiptNumber: 1 }, { unique: true });
feePaymentSchema.index({ schoolId: 1, paymentDate: -1 });
feePaymentSchema.index({ 'feeBreakdown.feeType': 1, 'feeBreakdown.period': 1 });

// Virtual for calculating total discount
feePaymentSchema.virtual('totalDiscount').get(function() {
  return this.discounts.reduce((total, discount) => total + discount.amount, 0);
});

// Virtual for calculating net amount
feePaymentSchema.virtual('netAmount').get(function() {
  const totalDiscount = this.discounts.reduce((total, discount) => total + discount.amount, 0);
  return this.paidAmount - totalDiscount;
});

// Virtual for payment status text
feePaymentSchema.virtual('statusText').get(function() {
  const statusMap = {
    paid: 'Payment Successful',
    pending: 'Payment Pending',
    failed: 'Payment Failed',
    refunded: 'Payment Refunded',
    partially_paid: 'Partially Paid'
  };
  return statusMap[this.status] || this.status;
});

// Method to check if payment is overdue
feePaymentSchema.methods.isOverdue = function() {
  return this.status !== 'paid' && this.dueDate < new Date();
};

// Method to calculate remaining balance
feePaymentSchema.methods.getRemainingBalance = function() {
  return this.dueAmount - this.paidAmount;
};

// Method to check if payment can be refunded
feePaymentSchema.methods.canBeRefunded = function() {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  return this.status === 'paid' && this.paymentDate > thirtyDaysAgo;
};

// Static method to get student's payment history
feePaymentSchema.statics.getStudentPaymentHistory = async function(studentId) {
  return this.find({ studentId })
    .sort('-paymentDate')
    .populate('feePlanId', 'name description')
    .select('-metadata -organizationId');
};

// Static method to get payment statistics
feePaymentSchema.statics.getPaymentStats = async function(schoolId, startDate, endDate) {
  return this.aggregate([
    {
      $match: {
        schoolId: mongoose.Types.ObjectId(schoolId),
        paymentDate: { $gte: startDate, $lte: endDate }
      }
    },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        totalAmount: { $sum: '$paidAmount' }
      }
    }
  ]);
};

// Static method to get overdue payments
feePaymentSchema.statics.getOverduePayments = async function(schoolId) {
  const today = new Date();
  return this.find({
    schoolId,
    status: { $in: ['pending', 'partially_paid'] },
    dueDate: { $lt: today }
  })
  .populate('studentId', 'name class section')
  .sort('dueDate');
};

// Middleware to generate receipt number
feePaymentSchema.pre('save', async function(next) {
  if (this.isNew) {
    const currentDate = new Date();
    const year = currentDate.getFullYear().toString().slice(-2);
    const month = (currentDate.getMonth() + 1).toString().padStart(2, '0');
    
    // Get the last receipt number for the current month
    const lastReceipt = await this.constructor.findOne({
      schoolId: this.schoolId,
      receiptNumber: new RegExp(`^${year}${month}`)
    })
    .sort('-receiptNumber');

    let sequence = '0001';
    if (lastReceipt) {
      const lastSequence = parseInt(lastReceipt.receiptNumber.slice(-4));
      sequence = (lastSequence + 1).toString().padStart(4, '0');
    }

    this.receiptNumber = `${year}${month}${sequence}`;
  }
  next();
});

// Middleware to validate payment amount
feePaymentSchema.pre('save', function(next) {
  if (this.paidAmount > this.dueAmount) {
    next(new Error('Paid amount cannot exceed due amount'));
  }
  next();
});

const FeePayment = mongoose.model('FeePayment', feePaymentSchema);
export default FeePayment;    