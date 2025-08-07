import Teacher from '../models/Teacher.js';
import School from '../models/School.js';
import Class from '../models/Class.js';

// @desc    Create new teacher
// @route   POST /api/teachers
// @access  Private/SchoolAdmin
export const createTeacher = async (req, res) => {
  try {
    const {
      employeeId,
      firstName,
      lastName,
      email,
      phone,
      dateOfBirth,
      gender,
      address,
      qualifications,
      specialization,
      experience,
      joiningDate,
      schoolId,
      subjects,
      documents,
      salary
    } = req.body;

    // Validate school
    const school = await School.findById(schoolId);
    if (!school) {
      return res.status(404).json({ message: 'School not found' });
    }

    // Check for duplicate employee ID in school
    const teacherExists = await Teacher.findOne({
      employeeId,
      schoolId
    });

    if (teacherExists) {
      return res.status(400).json({
        message: 'Teacher with this employee ID already exists in this school'
      });
    }

    // Check for duplicate email
    const emailExists = await Teacher.findOne({ email });
    if (emailExists) {
      return res.status(400).json({
        message: 'Teacher with this email already exists'
      });
    }

    const teacher = await Teacher.create({
      employeeId,
      firstName,
      lastName,
      email,
      phone,
      dateOfBirth,
      gender,
      address,
      qualifications,
      specialization,
      experience,
      joiningDate,
      schoolId,
      subjects,
      documents,
      salary,
      status: 'active'
    });

    const populatedTeacher = await Teacher.findById(teacher._id)
      .populate('schoolId', 'name')
      .populate('subjects.classId', 'name section');

    res.status(201).json(populatedTeacher);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all teachers (with filters)
// @route   GET /api/teachers
// @access  Private
export const getTeachers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let query = {};

    // Apply filters
    if (req.query.schoolId) query.schoolId = req.query.schoolId;
    if (req.query.status) query.status = req.query.status;
    if (req.query.specialization) query.specialization = req.query.specialization;
    if (req.query.search) {
      query.$or = [
        { firstName: { $regex: req.query.search, $options: 'i' } },
        { lastName: { $regex: req.query.search, $options: 'i' } },
        { email: { $regex: req.query.search, $options: 'i' } },
        { employeeId: { $regex: req.query.search, $options: 'i' } }
      ];
    }

    const teachers = await Teacher.find(query)
      .populate('schoolId', 'name')
      .populate('subjects.classId', 'name section')
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    const total = await Teacher.countDocuments(query);

    res.json({
      teachers,
      page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get teacher by ID
// @route   GET /api/teachers/:id
// @access  Private
export const getTeacherById = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id)
      .populate('schoolId', 'name')
      .populate('subjects.classId', 'name section');

    if (!teacher) {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    res.json(teacher);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update teacher
// @route   PUT /api/teachers/:id
// @access  Private/SchoolAdmin
export const updateTeacher = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id);

    if (!teacher) {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    // Check for duplicate employee ID if updating
    if (req.body.employeeId && req.body.employeeId !== teacher.employeeId) {
      const duplicateCheck = await Teacher.findOne({
        employeeId: req.body.employeeId,
        schoolId: teacher.schoolId,
        _id: { $ne: req.params.id }
      });

      if (duplicateCheck) {
        return res.status(400).json({
          message: 'Teacher with this employee ID already exists'
        });
      }
    }

    // Check for duplicate email if updating
    if (req.body.email && req.body.email !== teacher.email) {
      const emailExists = await Teacher.findOne({
        email: req.body.email,
        _id: { $ne: req.params.id }
      });

      if (emailExists) {
        return res.status(400).json({
          message: 'Teacher with this email already exists'
        });
      }
    }

    // Validate classes in subjects if updating
    if (req.body.subjects) {
      for (const subject of req.body.subjects) {
        const classExists = await Class.findOne({
          _id: subject.classId,
          schoolId: teacher.schoolId
        });

        if (!classExists) {
          return res.status(400).json({
            message: `Class ${subject.classId} not found in this school`
          });
        }
      }
    }

    const updatedTeacher = await Teacher.findByIdAndUpdate(
      req.params.id,
      { ...req.body },
      { new: true, runValidators: true }
    )
      .populate('schoolId', 'name')
      .populate('subjects.classId', 'name section');

    res.json(updatedTeacher);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete teacher
// @route   DELETE /api/teachers/:id
// @access  Private/SchoolAdmin
export const deleteTeacher = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id);

    if (!teacher) {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    // Soft delete - update status to 'inactive'
    teacher.status = 'inactive';
    await teacher.save();

    res.json({ message: 'Teacher marked as inactive' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Assign subjects to teacher
// @route   POST /api/teachers/:id/subjects
// @access  Private/SchoolAdmin
export const assignSubjects = async (req, res) => {
  try {
    const { subjects } = req.body;
    const teacher = await Teacher.findById(req.params.id);

    if (!teacher) {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    // Validate all classes belong to teacher's school
    for (const subject of subjects) {
      const classExists = await Class.findOne({
        _id: subject.classId,
        schoolId: teacher.schoolId
      });

      if (!classExists) {
        return res.status(400).json({
          message: `Class ${subject.classId} not found in this school`
        });
      }
    }

    teacher.subjects = subjects;
    await teacher.save();

    const updatedTeacher = await Teacher.findById(teacher._id)
      .populate('schoolId', 'name')
      .populate('subjects.classId', 'name section');

    res.json(updatedTeacher);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get teacher's schedule
// @route   GET /api/teachers/:id/schedule
// @access  Private
export const getTeacherSchedule = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id)
      .populate('subjects.classId', 'name section schedule');

    if (!teacher) {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    // Compile teacher's schedule from all assigned classes
    const schedule = teacher.subjects.reduce((acc, subject) => {
      const classSchedule = subject.classId.schedule || [];
      const subjectSchedule = classSchedule.filter(slot => 
        slot.subject === subject.name
      );

      return [...acc, ...subjectSchedule.map(slot => ({
        ...slot,
        className: subject.classId.name,
        section: subject.classId.section
      }))];
    }, []);

    res.json(schedule);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}; 