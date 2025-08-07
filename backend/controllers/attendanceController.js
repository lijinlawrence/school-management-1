import Attendance from '../models/Attendance.js';
import Class from '../models/Class.js';
import Student from '../models/Student.js';
import { startOfDay, endOfDay } from 'date-fns';

// @desc    Mark attendance for a class
// @route   POST /api/attendance
// @access  Private/Teacher
export const markAttendance = async (req, res) => {
  try {
    const { classId, date, attendanceRecords } = req.body;

    // Validate class
    const classData = await Class.findById(classId);
    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    // Check if attendance already marked for this date
    const existingAttendance = await Attendance.findOne({
      classId,
      date: {
        $gte: startOfDay(new Date(date)),
        $lte: endOfDay(new Date(date))
      }
    });

    if (existingAttendance) {
      return res.status(400).json({
        message: 'Attendance already marked for this date'
      });
    }

    // Validate all students belong to the class
    for (const record of attendanceRecords) {
      const student = await Student.findOne({
        _id: record.studentId,
        classId
      });

      if (!student) {
        return res.status(400).json({
          message: `Student ${record.studentId} not found in this class`
        });
      }
    }

    const attendance = await Attendance.create({
      classId,
      date,
      records: attendanceRecords,
      markedBy: req.user._id
    });

    const populatedAttendance = await Attendance.findById(attendance._id)
      .populate('classId', 'name section')
      .populate('records.studentId', 'firstName lastName admissionNumber')
      .populate('markedBy', 'firstName lastName');

    res.status(201).json(populatedAttendance);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get attendance records (with filters)
// @route   GET /api/attendance
// @access  Private
export const getAttendanceRecords = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let query = {};

    // Apply filters
    if (req.query.classId) query.classId = req.query.classId;
    if (req.query.startDate && req.query.endDate) {
      query.date = {
        $gte: startOfDay(new Date(req.query.startDate)),
        $lte: endOfDay(new Date(req.query.endDate))
      };
    }

    const attendance = await Attendance.find(query)
      .populate('classId', 'name section')
      .populate('records.studentId', 'firstName lastName admissionNumber')
      .populate('markedBy', 'firstName lastName')
      .skip(skip)
      .limit(limit)
      .sort({ date: -1 });

    const total = await Attendance.countDocuments(query);

    res.json({
      attendance,
      page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get attendance by ID
// @route   GET /api/attendance/:id
// @access  Private
export const getAttendanceById = async (req, res) => {
  try {
    const attendance = await Attendance.findById(req.params.id)
      .populate('classId', 'name section')
      .populate('records.studentId', 'firstName lastName admissionNumber')
      .populate('markedBy', 'firstName lastName');

    if (!attendance) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

    res.json(attendance);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update attendance
// @route   PUT /api/attendance/:id
// @access  Private/Teacher
export const updateAttendance = async (req, res) => {
  try {
    const attendance = await Attendance.findById(req.params.id);

    if (!attendance) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

    // Only allow updates on the same day
    if (!isSameDay(new Date(attendance.date), new Date())) {
      return res.status(400).json({
        message: 'Attendance can only be updated on the same day'
      });
    }

    // Validate all students belong to the class
    for (const record of req.body.records) {
      const student = await Student.findOne({
        _id: record.studentId,
        classId: attendance.classId
      });

      if (!student) {
        return res.status(400).json({
          message: `Student ${record.studentId} not found in this class`
        });
      }
    }

    attendance.records = req.body.records;
    attendance.lastModifiedBy = req.user._id;
    await attendance.save();

    const updatedAttendance = await Attendance.findById(attendance._id)
      .populate('classId', 'name section')
      .populate('records.studentId', 'firstName lastName admissionNumber')
      .populate('markedBy', 'firstName lastName')
      .populate('lastModifiedBy', 'firstName lastName');

    res.json(updatedAttendance);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get student attendance report
// @route   GET /api/attendance/student/:studentId
// @access  Private
export const getStudentAttendanceReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const student = await Student.findById(req.params.studentId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    let query = {
      'records.studentId': req.params.studentId
    };

    if (startDate && endDate) {
      query.date = {
        $gte: startOfDay(new Date(startDate)),
        $lte: endOfDay(new Date(endDate))
      };
    }

    const attendanceRecords = await Attendance.find(query)
      .populate('classId', 'name section')
      .sort({ date: 1 });

    // Calculate statistics
    const totalDays = attendanceRecords.length;
    const presentDays = attendanceRecords.filter(record => 
      record.records.find(r => 
        r.studentId.toString() === req.params.studentId && 
        r.status === 'present'
      )
    ).length;

    const absentDays = totalDays - presentDays;
    const attendancePercentage = totalDays > 0 
      ? (presentDays / totalDays) * 100 
      : 0;

    res.json({
      student: {
        id: student._id,
        name: `${student.firstName} ${student.lastName}`,
        admissionNumber: student.admissionNumber
      },
      attendanceRecords,
      statistics: {
        totalDays,
        presentDays,
        absentDays,
        attendancePercentage: Math.round(attendancePercentage * 100) / 100
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get class attendance report
// @route   GET /api/attendance/class/:classId/report
// @access  Private
export const getClassAttendanceReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const classData = await Class.findById(req.params.classId)
      .populate('students', 'firstName lastName admissionNumber');

    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    let query = {
      classId: req.params.classId
    };

    if (startDate && endDate) {
      query.date = {
        $gte: startOfDay(new Date(startDate)),
        $lte: endOfDay(new Date(endDate))
      };
    }

    const attendanceRecords = await Attendance.find(query).sort({ date: 1 });

    // Calculate statistics for each student
    const studentStats = {};
    classData.students.forEach(student => {
      studentStats[student._id] = {
        student: {
          id: student._id,
          name: `${student.firstName} ${student.lastName}`,
          admissionNumber: student.admissionNumber
        },
        presentDays: 0,
        absentDays: 0,
        totalDays: attendanceRecords.length
      };
    });

    // Process attendance records
    attendanceRecords.forEach(record => {
      record.records.forEach(attendance => {
        if (studentStats[attendance.studentId]) {
          if (attendance.status === 'present') {
            studentStats[attendance.studentId].presentDays++;
          } else {
            studentStats[attendance.studentId].absentDays++;
          }
        }
      });
    });

    // Calculate percentages
    Object.values(studentStats).forEach(stat => {
      stat.attendancePercentage = stat.totalDays > 0
        ? Math.round((stat.presentDays / stat.totalDays) * 100 * 100) / 100
        : 0;
    });

    res.json({
      class: {
        id: classData._id,
        name: classData.name,
        section: classData.section
      },
      period: {
        startDate: startDate || attendanceRecords[0]?.date,
        endDate: endDate || attendanceRecords[attendanceRecords.length - 1]?.date
      },
      studentStats: Object.values(studentStats)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}; 