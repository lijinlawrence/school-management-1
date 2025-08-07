import Examination from '../models/Examination.js';
import Result from '../models/Result.js';
import Class from '../models/Class.js';
import Student from '../models/Student.js';

// @desc    Create new examination
// @route   POST /api/examinations
// @access  Private/SchoolAdmin
export const createExamination = async (req, res) => {
  try {
    const {
      name,
      type,
      startDate,
      endDate,
      classId,
      subjects,
      totalMarks,
      passingMarks,
      instructions,
      academicYear
    } = req.body;

    // Validate class
    const classData = await Class.findById(classId);
    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    // Check for duplicate examination
    const examExists = await Examination.findOne({
      name,
      classId,
      academicYear,
      startDate: {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      }
    });

    if (examExists) {
      return res.status(400).json({
        message: 'Examination with this name already exists for this class and date range'
      });
    }

    const examination = await Examination.create({
      name,
      type,
      startDate,
      endDate,
      classId,
      subjects,
      totalMarks,
      passingMarks,
      instructions,
      academicYear,
      status: 'scheduled'
    });

    const populatedExam = await Examination.findById(examination._id)
      .populate('classId', 'name section')
      .populate('subjects.teacherId', 'firstName lastName');

    res.status(201).json(populatedExam);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all examinations
// @route   GET /api/examinations
// @access  Private
export const getExaminations = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let query = {};

    // Apply filters
    if (req.query.classId) query.classId = req.query.classId;
    if (req.query.academicYear) query.academicYear = req.query.academicYear;
    if (req.query.type) query.type = req.query.type;
    if (req.query.status) query.status = req.query.status;

    const examinations = await Examination.find(query)
      .populate('classId', 'name section')
      .populate('subjects.teacherId', 'firstName lastName')
      .skip(skip)
      .limit(limit)
      .sort({ startDate: -1 });

    const total = await Examination.countDocuments(query);

    res.json({
      examinations,
      page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get examination by ID
// @route   GET /api/examinations/:id
// @access  Private
export const getExaminationById = async (req, res) => {
  try {
    const examination = await Examination.findById(req.params.id)
      .populate('classId', 'name section')
      .populate('subjects.teacherId', 'firstName lastName');

    if (!examination) {
      return res.status(404).json({ message: 'Examination not found' });
    }

    res.json(examination);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update examination
// @route   PUT /api/examinations/:id
// @access  Private/SchoolAdmin
export const updateExamination = async (req, res) => {
  try {
    const examination = await Examination.findById(req.params.id);

    if (!examination) {
      return res.status(404).json({ message: 'Examination not found' });
    }

    // Don't allow updates if exam is completed
    if (examination.status === 'completed') {
      return res.status(400).json({
        message: 'Cannot update completed examination'
      });
    }

    const updatedExamination = await Examination.findByIdAndUpdate(
      req.params.id,
      { ...req.body },
      { new: true, runValidators: true }
    )
      .populate('classId', 'name section')
      .populate('subjects.teacherId', 'firstName lastName');

    res.json(updatedExamination);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete examination
// @route   DELETE /api/examinations/:id
// @access  Private/SchoolAdmin
export const deleteExamination = async (req, res) => {
  try {
    const examination = await Examination.findById(req.params.id);

    if (!examination) {
      return res.status(404).json({ message: 'Examination not found' });
    }

    // Don't allow deletion if exam is completed
    if (examination.status === 'completed') {
      return res.status(400).json({
        message: 'Cannot delete completed examination'
      });
    }

    await examination.remove();
    res.json({ message: 'Examination removed' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Submit examination results
// @route   POST /api/examinations/:id/results
// @access  Private/Teacher
export const submitResults = async (req, res) => {
  try {
    const { results } = req.body;
    const examination = await Examination.findById(req.params.id);

    if (!examination) {
      return res.status(404).json({ message: 'Examination not found' });
    }

    // Validate all students belong to the class
    for (const result of results) {
      const student = await Student.findOne({
        _id: result.studentId,
        classId: examination.classId
      });

      if (!student) {
        return res.status(400).json({
          message: `Student ${result.studentId} not found in this class`
        });
      }

      // Validate marks
      for (const subject of result.subjects) {
        const examSubject = examination.subjects.find(s => s._id.toString() === subject.subjectId);
        if (!examSubject) {
          return res.status(400).json({
            message: `Invalid subject ${subject.subjectId}`
          });
        }

        if (subject.marks > examination.totalMarks) {
          return res.status(400).json({
            message: `Marks cannot exceed total marks for subject ${subject.subjectId}`
          });
        }
      }
    }

    // Create results
    const createdResults = await Result.create(
      results.map(result => ({
        examinationId: examination._id,
        studentId: result.studentId,
        subjects: result.subjects,
        remarks: result.remarks,
        submittedBy: req.user._id
      }))
    );

    // Update examination status if all results are submitted
    const totalStudents = await Student.countDocuments({ classId: examination.classId });
    const submittedResults = await Result.countDocuments({ examinationId: examination._id });

    if (submittedResults >= totalStudents) {
      examination.status = 'completed';
      await examination.save();
    }

    res.status(201).json(createdResults);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get student results
// @route   GET /api/examinations/results/student/:studentId
// @access  Private
export const getStudentResults = async (req, res) => {
  try {
    const { academicYear } = req.query;
    const student = await Student.findById(req.params.studentId);

    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    let query = { studentId: req.params.studentId };
    
    if (academicYear) {
      const examinations = await Examination.find({ academicYear });
      query.examinationId = { $in: examinations.map(exam => exam._id) };
    }

    const results = await Result.find(query)
      .populate({
        path: 'examinationId',
        select: 'name type startDate totalMarks passingMarks',
        populate: {
          path: 'subjects.teacherId',
          select: 'firstName lastName'
        }
      });

    // Calculate statistics
    const statistics = results.reduce((acc, result) => {
      const totalMarks = result.subjects.reduce((sum, subject) => sum + subject.marks, 0);
      const percentage = (totalMarks / (result.examinationId.totalMarks * result.subjects.length)) * 100;
      const passed = percentage >= result.examinationId.passingMarks;

      return {
        totalExams: acc.totalExams + 1,
        totalPassed: acc.totalPassed + (passed ? 1 : 0),
        averagePercentage: acc.averagePercentage + percentage
      };
    }, { totalExams: 0, totalPassed: 0, averagePercentage: 0 });

    if (statistics.totalExams > 0) {
      statistics.averagePercentage = Math.round(statistics.averagePercentage / statistics.totalExams);
    }

    res.json({
      student: {
        id: student._id,
        name: `${student.firstName} ${student.lastName}`,
        admissionNumber: student.admissionNumber
      },
      results,
      statistics
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get class results
// @route   GET /api/examinations/:id/results/class
// @access  Private
export const getClassResults = async (req, res) => {
  try {
    const examination = await Examination.findById(req.params.id)
      .populate('classId', 'name section');

    if (!examination) {
      return res.status(404).json({ message: 'Examination not found' });
    }

    const results = await Result.find({ examinationId: examination._id })
      .populate('studentId', 'firstName lastName admissionNumber');

    // Calculate class statistics
    const totalStudents = results.length;
    let passedStudents = 0;
    let highestMarks = 0;
    let lowestMarks = examination.totalMarks * examination.subjects.length;
    let totalMarks = 0;

    const studentStats = results.map(result => {
      const studentTotal = result.subjects.reduce((sum, subject) => sum + subject.marks, 0);
      const percentage = (studentTotal / (examination.totalMarks * examination.subjects.length)) * 100;
      const passed = percentage >= examination.passingMarks;

      if (passed) passedStudents++;
      if (studentTotal > highestMarks) highestMarks = studentTotal;
      if (studentTotal < lowestMarks) lowestMarks = studentTotal;
      totalMarks += studentTotal;

      return {
        student: {
          id: result.studentId._id,
          name: `${result.studentId.firstName} ${result.studentId.lastName}`,
          admissionNumber: result.studentId.admissionNumber
        },
        totalMarks: studentTotal,
        percentage: Math.round(percentage * 100) / 100,
        passed,
        subjects: result.subjects
      };
    });

    res.json({
      examination: {
        id: examination._id,
        name: examination.name,
        type: examination.type,
        class: examination.classId
      },
      statistics: {
        totalStudents,
        passedStudents,
        failedStudents: totalStudents - passedStudents,
        passPercentage: Math.round((passedStudents / totalStudents) * 100),
        highestMarks,
        lowestMarks,
        averageMarks: Math.round(totalMarks / totalStudents),
      },
      studentStats: studentStats.sort((a, b) => b.totalMarks - a.totalMarks)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}; 