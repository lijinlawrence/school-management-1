import Fee from '../models/Fee.js';
import FeeStructure from '../models/FeeStructure.js';
import Payment from '../models/Payment.js';
import Student from '../models/Student.js';
import Class from '../models/Class.js';

// @desc    Create fee structure
// @route   POST /api/fees/structure
// @access  Private/SchoolAdmin
export const createFeeStructure = async (req, res) => {
  try {
    const {
      academicYear,
      classId,
      feeTypes,
      dueDate,
      lateFeeAmount,
      discounts
    } = req.body;

    // Validate class
    const classData = await Class.findById(classId);
    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    // Check for existing fee structure
    const existingStructure = await FeeStructure.findOne({
      academicYear,
      classId
    });

    if (existingStructure) {
      return res.status(400).json({
        message: 'Fee structure already exists for this class and academic year'
      });
    }

    const feeStructure = await FeeStructure.create({
      academicYear,
      classId,
      feeTypes,
      dueDate,
      lateFeeAmount,
      discounts
    });

    const populatedStructure = await FeeStructure.findById(feeStructure._id)
      .populate('classId', 'name section');

    res.status(201).json(populatedStructure);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all fee structures
// @route   GET /api/fees/structure
// @access  Private/SchoolAdmin
export const getFeeStructures = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let query = {};

    // Apply filters
    if (req.query.academicYear) query.academicYear = req.query.academicYear;
    if (req.query.classId) query.classId = req.query.classId;

    const feeStructures = await FeeStructure.find(query)
      .populate('classId', 'name section')
      .skip(skip)
      .limit(limit)
      .sort({ academicYear: -1 });

    const total = await FeeStructure.countDocuments(query);

    res.json({
      feeStructures,
      page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Generate student fees
// @route   POST /api/fees/generate
// @access  Private/SchoolAdmin
export const generateStudentFees = async (req, res) => {
  try {
    const { academicYear, classId, month } = req.body;

    // Validate fee structure exists
    const feeStructure = await FeeStructure.findOne({
      academicYear,
      classId
    });

    if (!feeStructure) {
      return res.status(404).json({
        message: 'Fee structure not found for this class and academic year'
      });
    }

    // Get all students in the class
    const students = await Student.find({ classId });

    // Generate fees for each student
    const generatedFees = [];
    for (const student of students) {
      // Check if fee already generated for this month
      const existingFee = await Fee.findOne({
        studentId: student._id,
        academicYear,
        month
      });

      if (!existingFee) {
        let totalAmount = 0;
        const feeBreakdown = feeStructure.feeTypes.map(feeType => {
          totalAmount += feeType.amount;
          return {
            type: feeType.type,
            amount: feeType.amount
          };
        });

        // Apply discounts if any
        let discountAmount = 0;
        if (student.feeDiscount) {
          const discount = feeStructure.discounts.find(
            d => d.type === student.feeDiscount.type
          );
          if (discount) {
            discountAmount = (totalAmount * discount.percentage) / 100;
          }
        }

        const fee = await Fee.create({
          studentId: student._id,
          classId,
          academicYear,
          month,
          dueDate: feeStructure.dueDate,
          totalAmount: totalAmount - discountAmount,
          discountAmount,
          breakdown: feeBreakdown,
          status: 'pending'
        });

        generatedFees.push(fee);
      }
    }

    const populatedFees = await Fee.find({
      _id: { $in: generatedFees.map(f => f._id) }
    })
      .populate('studentId', 'firstName lastName admissionNumber')
      .populate('classId', 'name section');

    res.status(201).json(populatedFees);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get student fees
// @route   GET /api/fees/student/:studentId
// @access  Private
export const getStudentFees = async (req, res) => {
  try {
    const { academicYear } = req.query;
    
    let query = { studentId: req.params.studentId };
    if (academicYear) query.academicYear = academicYear;

    const fees = await Fee.find(query)
      .populate('studentId', 'firstName lastName admissionNumber')
      .populate('classId', 'name section')
      .sort({ dueDate: 1 });

    // Get payment history
    const payments = await Payment.find({ studentId: req.params.studentId })
      .sort({ date: -1 });

    // Calculate statistics
    const statistics = {
      totalFees: 0,
      totalPaid: 0,
      totalPending: 0,
      totalOverdue: 0
    };

    fees.forEach(fee => {
      statistics.totalFees += fee.totalAmount;
      if (fee.status === 'paid') {
        statistics.totalPaid += fee.totalAmount;
      } else {
        statistics.totalPending += fee.totalAmount;
        if (new Date() > new Date(fee.dueDate)) {
          statistics.totalOverdue += fee.totalAmount;
        }
      }
    });

    res.json({
      fees,
      payments,
      statistics
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Record fee payment
// @route   POST /api/fees/payment
// @access  Private/SchoolAdmin
export const recordPayment = async (req, res) => {
  try {
    const {
      studentId,
      feeId,
      amount,
      paymentMethod,
      transactionId,
      remarks
    } = req.body;

    // Validate fee
    const fee = await Fee.findById(feeId);
    if (!fee) {
      return res.status(404).json({ message: 'Fee not found' });
    }

    if (fee.status === 'paid') {
      return res.status(400).json({ message: 'Fee already paid' });
    }

    // Create payment record
    const payment = await Payment.create({
      studentId,
      feeId,
      amount,
      paymentMethod,
      transactionId,
      remarks,
      date: new Date(),
      recordedBy: req.user._id
    });

    // Update fee status
    fee.status = 'paid';
    fee.paymentId = payment._id;
    await fee.save();

    const populatedPayment = await Payment.findById(payment._id)
      .populate('studentId', 'firstName lastName admissionNumber')
      .populate('recordedBy', 'firstName lastName');

    res.status(201).json(populatedPayment);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get payment details
// @route   GET /api/fees/payment/:id
// @access  Private
export const getPaymentDetails = async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate('studentId', 'firstName lastName admissionNumber')
      .populate('feeId')
      .populate('recordedBy', 'firstName lastName');

    if (!payment) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    res.json(payment);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get fee defaulters
// @route   GET /api/fees/defaulters
// @access  Private/SchoolAdmin
export const getFeeDefaulters = async (req, res) => {
  try {
    const { academicYear, classId } = req.query;
    const currentDate = new Date();

    let query = {
      status: 'pending',
      dueDate: { $lt: currentDate }
    };

    if (academicYear) query.academicYear = academicYear;
    if (classId) query.classId = classId;

    const defaulters = await Fee.find(query)
      .populate('studentId', 'firstName lastName admissionNumber')
      .populate('classId', 'name section')
      .sort({ dueDate: 1 });

    // Group by student
    const defaultersByStudent = {};
    defaulters.forEach(fee => {
      const studentId = fee.studentId._id.toString();
      if (!defaultersByStudent[studentId]) {
        defaultersByStudent[studentId] = {
          student: fee.studentId,
          class: fee.classId,
          totalDue: 0,
          overdueFees: []
        };
      }
      defaultersByStudent[studentId].totalDue += fee.totalAmount;
      defaultersByStudent[studentId].overdueFees.push({
        month: fee.month,
        amount: fee.totalAmount,
        dueDate: fee.dueDate
      });
    });

    res.json(Object.values(defaultersByStudent));
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}; 