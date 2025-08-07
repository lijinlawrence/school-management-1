import Student from '../models/Student.js';
import Class from '../models/Class.js';
import School from '../models/School.js';

// @desc    Create new student
// @route   POST /api/students
// @access  Private/SchoolAdmin
export const createStudent = async (req, res) => {
  try {
    const {
      admissionNumber,
      firstName,
      lastName,
      dateOfBirth,
      gender,
      bloodGroup,
      email,
      phone,
      address,
      guardianName,
      guardianRelation,
      guardianPhone,
      guardianEmail,
      classId,
      schoolId,
      academicYear,
      previousSchool,
      medicalConditions,
      emergencyContact
    } = req.body;

    // Validate school
    const school = await School.findById(schoolId);
    if (!school) {
      return res.status(404).json({ message: 'School not found' });
    }

    // Validate class
    const classExists = await Class.findOne({ _id: classId, schoolId });
    if (!classExists) {
      return res.status(404).json({ message: 'Class not found in this school' });
    }

    // Check for duplicate admission number in school
    const studentExists = await Student.findOne({
      admissionNumber,
      schoolId,
      academicYear
    });

    if (studentExists) {
      return res.status(400).json({
        message: 'Student with this admission number already exists for this academic year'
      });
    }

    const student = await Student.create({
      admissionNumber,
      firstName,
      lastName,
      dateOfBirth,
      gender,
      bloodGroup,
      email,
      phone,
      address,
      guardianName,
      guardianRelation,
      guardianPhone,
      guardianEmail,
      classId,
      schoolId,
      academicYear,
      previousSchool,
      medicalConditions,
      emergencyContact,
      status: 'active'
    });

    const populatedStudent = await Student.findById(student._id)
      .populate('classId', 'name section')
      .populate('schoolId', 'name');

    res.status(201).json(populatedStudent);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all students (with filters)
// @route   GET /api/students
// @access  Private
export const getStudents = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let query = {};

    // Apply filters
    if (req.query.schoolId) query.schoolId = req.query.schoolId;
    if (req.query.classId) query.classId = req.query.classId;
    if (req.query.academicYear) query.academicYear = req.query.academicYear;
    if (req.query.status) query.status = req.query.status;
    if (req.query.search) {
      query.$or = [
        { firstName: { $regex: req.query.search, $options: 'i' } },
        { lastName: { $regex: req.query.search, $options: 'i' } },
        { admissionNumber: { $regex: req.query.search, $options: 'i' } }
      ];
    }

    const students = await Student.find(query)
      .populate('classId', 'name section')
      .populate('schoolId', 'name')
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    const total = await Student.countDocuments(query);

    res.json({
      students,
      page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get student by ID
// @route   GET /api/students/:id
// @access  Private
export const getStudentById = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id)
      .populate('classId', 'name section')
      .populate('schoolId', 'name');

    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    res.json(student);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update student
// @route   PUT /api/students/:id
// @access  Private/SchoolAdmin
export const updateStudent = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    // If updating class, validate new class belongs to same school
    if (req.body.classId) {
      const newClass = await Class.findOne({
        _id: req.body.classId,
        schoolId: student.schoolId
      });

      if (!newClass) {
        return res.status(400).json({
          message: 'Invalid class selected for this school'
        });
      }
    }

    // Check for duplicate admission number if updating
    if (req.body.admissionNumber && req.body.admissionNumber !== student.admissionNumber) {
      const duplicateCheck = await Student.findOne({
        admissionNumber: req.body.admissionNumber,
        schoolId: student.schoolId,
        academicYear: student.academicYear,
        _id: { $ne: req.params.id }
      });

      if (duplicateCheck) {
        return res.status(400).json({
          message: 'Student with this admission number already exists'
        });
      }
    }

    const updatedStudent = await Student.findByIdAndUpdate(
      req.params.id,
      { ...req.body },
      { new: true, runValidators: true }
    )
      .populate('classId', 'name section')
      .populate('schoolId', 'name');

    res.json(updatedStudent);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete student
// @route   DELETE /api/students/:id
// @access  Private/SchoolAdmin
export const deleteStudent = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    // Soft delete - update status to 'inactive'
    student.status = 'inactive';
    await student.save();

    res.json({ message: 'Student marked as inactive' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Bulk import students
// @route   POST /api/students/bulk-import
// @access  Private/SchoolAdmin
export const bulkImportStudents = async (req, res) => {
  try {
    const { students, schoolId, classId, academicYear } = req.body;

    // Validate school and class
    const school = await School.findById(schoolId);
    if (!school) {
      return res.status(404).json({ message: 'School not found' });
    }

    const classExists = await Class.findOne({ _id: classId, schoolId });
    if (!classExists) {
      return res.status(404).json({ message: 'Class not found in this school' });
    }

    // Process each student
    const results = {
      success: [],
      failures: []
    };

    for (const studentData of students) {
      try {
        const studentExists = await Student.findOne({
          admissionNumber: studentData.admissionNumber,
          schoolId,
          academicYear
        });

        if (studentExists) {
          results.failures.push({
            admissionNumber: studentData.admissionNumber,
            reason: 'Duplicate admission number'
          });
          continue;
        }

        const student = await Student.create({
          ...studentData,
          schoolId,
          classId,
          academicYear,
          status: 'active'
        });

        results.success.push(student);
      } catch (error) {
        results.failures.push({
          admissionNumber: studentData.admissionNumber,
          reason: error.message
        });
      }
    }

    res.status(201).json({
      message: 'Bulk import completed',
      successCount: results.success.length,
      failureCount: results.failures.length,
      failures: results.failures
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}; 