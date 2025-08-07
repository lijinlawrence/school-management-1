import Timetable from '../models/Timetable.js';
import Class from '../models/Class.js';
import Teacher from '../models/Teacher.js';

// @desc    Create class timetable
// @route   POST /api/timetables
// @access  Private/SchoolAdmin
export const createTimetable = async (req, res) => {
  try {
    const {
      classId,
      academicYear,
      schedule,
      effectiveFrom,
      effectiveTo
    } = req.body;

    // Validate class
    const classData = await Class.findById(classId);
    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    // Check for overlapping timetable
    const existingTimetable = await Timetable.findOne({
      classId,
      academicYear,
      $or: [
        {
          effectiveFrom: { $lte: new Date(effectiveFrom) },
          effectiveTo: { $gte: new Date(effectiveFrom) }
        },
        {
          effectiveFrom: { $lte: new Date(effectiveTo) },
          effectiveTo: { $gte: new Date(effectiveTo) }
        }
      ]
    });

    if (existingTimetable) {
      return res.status(400).json({
        message: 'Overlapping timetable exists for this period'
      });
    }

    // Validate teachers and check for schedule conflicts
    for (const day of schedule) {
      for (const period of day.periods) {
        if (period.teacherId) {
          // Validate teacher exists
          const teacher = await Teacher.findById(period.teacherId);
          if (!teacher) {
            return res.status(404).json({
              message: `Teacher ${period.teacherId} not found`
            });
          }

          // Check for teacher schedule conflict
          const conflictingTimetable = await Timetable.findOne({
            'schedule.day': day.day,
            'schedule.periods': {
              $elemMatch: {
                teacherId: period.teacherId,
                startTime: period.startTime,
                endTime: period.endTime
              }
            },
            effectiveFrom: { $lte: new Date(effectiveTo) },
            effectiveTo: { $gte: new Date(effectiveFrom) }
          });

          if (conflictingTimetable) {
            return res.status(400).json({
              message: `Schedule conflict for teacher ${teacher.firstName} ${teacher.lastName} on ${day.day}`
            });
          }
        }
      }
    }

    const timetable = await Timetable.create({
      classId,
      academicYear,
      schedule,
      effectiveFrom,
      effectiveTo,
      status: 'active'
    });

    const populatedTimetable = await Timetable.findById(timetable._id)
      .populate('classId', 'name section')
      .populate('schedule.periods.teacherId', 'firstName lastName')
      .populate('schedule.periods.subjectId', 'name');

    res.status(201).json(populatedTimetable);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all timetables
// @route   GET /api/timetables
// @access  Private
export const getTimetables = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let query = {};

    // Apply filters
    if (req.query.classId) query.classId = req.query.classId;
    if (req.query.academicYear) query.academicYear = req.query.academicYear;
    if (req.query.status) query.status = req.query.status;

    const timetables = await Timetable.find(query)
      .populate('classId', 'name section')
      .populate('schedule.periods.teacherId', 'firstName lastName')
      .populate('schedule.periods.subjectId', 'name')
      .skip(skip)
      .limit(limit)
      .sort({ effectiveFrom: -1 });

    const total = await Timetable.countDocuments(query);

    res.json({
      timetables,
      page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get timetable by ID
// @route   GET /api/timetables/:id
// @access  Private
export const getTimetableById = async (req, res) => {
  try {
    const timetable = await Timetable.findById(req.params.id)
      .populate('classId', 'name section')
      .populate('schedule.periods.teacherId', 'firstName lastName')
      .populate('schedule.periods.subjectId', 'name');

    if (!timetable) {
      return res.status(404).json({ message: 'Timetable not found' });
    }

    res.json(timetable);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update timetable
// @route   PUT /api/timetables/:id
// @access  Private/SchoolAdmin
export const updateTimetable = async (req, res) => {
  try {
    const timetable = await Timetable.findById(req.params.id);

    if (!timetable) {
      return res.status(404).json({ message: 'Timetable not found' });
    }

    // Validate teachers and check for schedule conflicts if schedule is being updated
    if (req.body.schedule) {
      for (const day of req.body.schedule) {
        for (const period of day.periods) {
          if (period.teacherId) {
            // Validate teacher exists
            const teacher = await Teacher.findById(period.teacherId);
            if (!teacher) {
              return res.status(404).json({
                message: `Teacher ${period.teacherId} not found`
              });
            }

            // Check for teacher schedule conflict
            const conflictingTimetable = await Timetable.findOne({
              _id: { $ne: req.params.id },
              'schedule.day': day.day,
              'schedule.periods': {
                $elemMatch: {
                  teacherId: period.teacherId,
                  startTime: period.startTime,
                  endTime: period.endTime
                }
              },
              effectiveFrom: { $lte: new Date(req.body.effectiveTo || timetable.effectiveTo) },
              effectiveTo: { $gte: new Date(req.body.effectiveFrom || timetable.effectiveFrom) }
            });

            if (conflictingTimetable) {
              return res.status(400).json({
                message: `Schedule conflict for teacher ${teacher.firstName} ${teacher.lastName} on ${day.day}`
              });
            }
          }
        }
      }
    }

    const updatedTimetable = await Timetable.findByIdAndUpdate(
      req.params.id,
      { ...req.body },
      { new: true, runValidators: true }
    )
      .populate('classId', 'name section')
      .populate('schedule.periods.teacherId', 'firstName lastName')
      .populate('schedule.periods.subjectId', 'name');

    res.json(updatedTimetable);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete timetable
// @route   DELETE /api/timetables/:id
// @access  Private/SchoolAdmin
export const deleteTimetable = async (req, res) => {
  try {
    const timetable = await Timetable.findById(req.params.id);

    if (!timetable) {
      return res.status(404).json({ message: 'Timetable not found' });
    }

    await timetable.remove();
    res.json({ message: 'Timetable removed' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get teacher's timetable
// @route   GET /api/timetables/teacher/:teacherId
// @access  Private
export const getTeacherTimetable = async (req, res) => {
  try {
    const { academicYear } = req.query;
    
    let query = {
      'schedule.periods.teacherId': req.params.teacherId,
      status: 'active'
    };

    if (academicYear) {
      query.academicYear = academicYear;
    }

    const timetables = await Timetable.find(query)
      .populate('classId', 'name section')
      .populate('schedule.periods.subjectId', 'name');

    // Restructure data for teacher's schedule
    const schedule = {};
    timetables.forEach(timetable => {
      timetable.schedule.forEach(day => {
        if (!schedule[day.day]) {
          schedule[day.day] = [];
        }

        day.periods.forEach(period => {
          if (period.teacherId.toString() === req.params.teacherId) {
            schedule[day.day].push({
              ...period.toObject(),
              className: timetable.classId.name,
              section: timetable.classId.section
            });
          }
        });
      });
    });

    res.json({
      teacherId: req.params.teacherId,
      academicYear,
      schedule
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get current class timetable
// @route   GET /api/timetables/class/:classId/current
// @access  Private
export const getCurrentClassTimetable = async (req, res) => {
  try {
    const currentDate = new Date();
    
    const timetable = await Timetable.findOne({
      classId: req.params.classId,
      effectiveFrom: { $lte: currentDate },
      effectiveTo: { $gte: currentDate },
      status: 'active'
    })
      .populate('schedule.periods.teacherId', 'firstName lastName')
      .populate('schedule.periods.subjectId', 'name');

    if (!timetable) {
      return res.status(404).json({ message: 'No active timetable found for this class' });
    }

    res.json(timetable);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}; 