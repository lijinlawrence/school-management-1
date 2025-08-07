import Class from '../models/Class.js';
import Teacher from '../models/Teacher.js';
import Student from '../models/Student.js';

// @desc    Create new class
// @route   POST /api/classes
// @access  Private/SchoolAdmin
export const createClass = async (req, res) => {
  try {
    const {
      name,
      section,
      academicYear,
      classTeacher,
      subjects,
      schedule,
      maxStudents
    } = req.body;

    // Validate class teacher
    const teacher = await Teacher.findById(classTeacher);
    if (!teacher) {
      return res.status(404).json({ message: 'Class teacher not found' });
    }

    // Check if teacher is already assigned as class teacher
    const existingClass = await Class.findOne({
      classTeacher,
      academicYear,
      status: 'active'
    });

    if (existingClass) {
      return res.status(400).json({
        message: 'Teacher is already assigned as class teacher for another class'
      });
    }

    // Validate subject teachers
    if (subjects && subjects.length > 0) {
      const teacherIds = subjects.map(subject => subject.teacher);
      const validTeachers = await Teacher.find({
        _id: { $in: teacherIds },
        schoolId: req.user.schoolId
      });

      if (validTeachers.length !== teacherIds.length) {
        return res.status(400).json({
          message: 'One or more invalid teacher IDs provided'
        });
      }
    }

    // Check for duplicate class
    const duplicateClass = await Class.findOne({
      name,
      section,
      academicYear,
      schoolId: req.user.schoolId,
      status: 'active'
    });

    if (duplicateClass) {
      return res.status(400).json({
        message: 'Class with this name and section already exists for this academic year'
      });
    }

    const classData = await Class.create({
      name,
      section,
      academicYear,
      classTeacher,
      subjects,
      schedule,
      maxStudents,
      schoolId: req.user.schoolId,
      status: 'active'
    });

    const populatedClass = await Class.findById(classData._id)
      .populate('classTeacher', 'firstName lastName email')
      .populate('subjects.teacher', 'firstName lastName email');

    res.status(201).json(populatedClass);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all classes
// @route   GET /api/classes
// @access  Private
export const getClasses = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let query = { schoolId: req.user.schoolId };

    // Apply filters
    if (req.query.academicYear) query.academicYear = req.query.academicYear;
    if (req.query.status) query.status = req.query.status;
    if (req.query.teacher) query.classTeacher = req.query.teacher;

    // Search by name or section
    if (req.query.search) {
      query.$or = [
        { name: { $regex: req.query.search, $options: 'i' } },
        { section: { $regex: req.query.search, $options: 'i' } }
      ];
    }

    const classes = await Class.find(query)
      .populate('classTeacher', 'firstName lastName email')
      .populate('subjects.teacher', 'firstName lastName email')
      .populate({
        path: 'students',
        select: 'firstName lastName admissionNumber',
        options: { limit: 5 } // Preview of first 5 students
      })
      .skip(skip)
      .limit(limit)
      .sort({ name: 1, section: 1 });

    const total = await Class.countDocuments(query);

    // Get student count for each class
    const classesWithCount = await Promise.all(classes.map(async (cls) => {
      const studentCount = await Student.countDocuments({
        classId: cls._id,
        status: 'active'
      });
      return {
        ...cls.toObject(),
        currentStudents: studentCount
      };
    }));

    res.json({
      classes: classesWithCount,
      page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get class by ID
// @route   GET /api/classes/:id
// @access  Private
export const getClassById = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id)
      .populate('classTeacher', 'firstName lastName email')
      .populate('subjects.teacher', 'firstName lastName email')
      .populate({
        path: 'students',
        select: 'firstName lastName admissionNumber email guardianDetails'
      });

    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    // Get current student count
    const studentCount = await Student.countDocuments({
      classId: classData._id,
      status: 'active'
    });

    // Get class statistics
    const statistics = {
      totalStudents: studentCount,
      availableSeats: classData.maxStudents - studentCount,
      genderDistribution: await Student.aggregate([
        {
          $match: {
            classId: classData._id,
            status: 'active'
          }
        },
        {
          $group: {
            _id: '$gender',
            count: { $sum: 1 }
          }
        }
      ])
    };

    res.json({
      ...classData.toObject(),
      statistics
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update class
// @route   PUT /api/classes/:id
// @access  Private/SchoolAdmin
export const updateClass = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id);

    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    // Validate class teacher if being updated
    if (req.body.classTeacher) {
      const teacher = await Teacher.findById(req.body.classTeacher);
      if (!teacher) {
        return res.status(404).json({ message: 'Class teacher not found' });
      }

      // Check if teacher is already assigned to another class
      const existingClass = await Class.findOne({
        _id: { $ne: req.params.id },
        classTeacher: req.body.classTeacher,
        academicYear: req.body.academicYear || classData.academicYear,
        status: 'active'
      });

      if (existingClass) {
        return res.status(400).json({
          message: 'Teacher is already assigned as class teacher for another class'
        });
      }
    }

    // Validate subject teachers if being updated
    if (req.body.subjects) {
      const teacherIds = req.body.subjects.map(subject => subject.teacher);
      const validTeachers = await Teacher.find({
        _id: { $in: teacherIds },
        schoolId: req.user.schoolId
      });

      if (validTeachers.length !== teacherIds.length) {
        return res.status(400).json({
          message: 'One or more invalid teacher IDs provided'
        });
      }
    }

    const updatedClass = await Class.findByIdAndUpdate(
      req.params.id,
      { ...req.body },
      { new: true, runValidators: true }
    )
      .populate('classTeacher', 'firstName lastName email')
      .populate('subjects.teacher', 'firstName lastName email')
      .populate({
        path: 'students',
        select: 'firstName lastName admissionNumber'
      });

    res.json(updatedClass);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete class
// @route   DELETE /api/classes/:id
// @access  Private/SchoolAdmin
export const deleteClass = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id);

    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    // Check if class has active students
    const studentCount = await Student.countDocuments({
      classId: classData._id,
      status: 'active'
    });

    if (studentCount > 0) {
      return res.status(400).json({
        message: 'Cannot delete class with active students'
      });
    }

    await classData.remove();
    res.json({ message: 'Class removed' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get class subjects
// @route   GET /api/classes/:id/subjects
// @access  Private
export const getClassSubjects = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id)
      .populate('subjects.teacher', 'firstName lastName email');

    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    res.json(classData.subjects);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update class subjects
// @route   PUT /api/classes/:id/subjects
// @access  Private/SchoolAdmin
export const updateClassSubjects = async (req, res) => {
  try {
    const { subjects } = req.body;
    const classData = await Class.findById(req.params.id);

    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    // Validate teachers
    const teacherIds = subjects.map(subject => subject.teacher);
    const validTeachers = await Teacher.find({
      _id: { $in: teacherIds },
      schoolId: req.user.schoolId
    });

    if (validTeachers.length !== teacherIds.length) {
      return res.status(400).json({
        message: 'One or more invalid teacher IDs provided'
      });
    }

    classData.subjects = subjects;
    await classData.save();

    const updatedClass = await Class.findById(req.params.id)
      .populate('subjects.teacher', 'firstName lastName email');

    res.json(updatedClass.subjects);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get class students
// @route   GET /api/classes/:id/students
// @access  Private
export const getClassStudents = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let query = {
      classId: req.params.id,
      status: 'active'
    };

    // Search by name or admission number
    if (req.query.search) {
      query.$or = [
        { firstName: { $regex: req.query.search, $options: 'i' } },
        { lastName: { $regex: req.query.search, $options: 'i' } },
        { admissionNumber: { $regex: req.query.search, $options: 'i' } }
      ];
    }

    const students = await Student.find(query)
      .select('firstName lastName admissionNumber email gender guardianDetails')
      .skip(skip)
      .limit(limit)
      .sort({ firstName: 1, lastName: 1 });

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