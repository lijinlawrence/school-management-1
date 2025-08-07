import Assignment from '../models/Assignment.js';
import Student from '../models/Student.js';
import Class from '../models/Class.js';

// @desc    Create new assignment
// @route   POST /api/assignments
// @access  Private/Teacher
export const createAssignment = async (req, res) => {
  try {
    const {
      title,
      description,
      classId,
      subjectId,
      dueDate,
      maxMarks,
      attachments,
      assignmentType
    } = req.body;

    // Validate class
    const classExists = await Class.findOne({
      _id: classId,
      'subjects.teacher': req.user._id,
      schoolId: req.user.schoolId
    });

    if (!classExists) {
      return res.status(404).json({
        message: 'Class not found or you are not authorized to create assignments for this class'
      });
    }

    const assignment = await Assignment.create({
      title,
      description,
      classId,
      subjectId,
      teacherId: req.user._id,
      dueDate,
      maxMarks,
      attachments,
      assignmentType,
      schoolId: req.user.schoolId,
      status: 'active'
    });

    res.status(201).json(assignment);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all assignments (filtered by class, subject, teacher)
// @route   GET /api/assignments
// @access  Private
export const getAssignments = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let query = { schoolId: req.user.schoolId };

    // Apply filters
    if (req.query.classId) query.classId = req.query.classId;
    if (req.query.subjectId) query.subjectId = req.query.subjectId;
    if (req.query.teacherId) query.teacherId = req.query.teacherId;
    if (req.query.status) query.status = req.query.status;
    if (req.query.assignmentType) query.assignmentType = req.query.assignmentType;

    // Date range filter
    if (req.query.startDate && req.query.endDate) {
      query.dueDate = {
        $gte: new Date(req.query.startDate),
        $lte: new Date(req.query.endDate)
      };
    }

    // Search by title or description
    if (req.query.search) {
      query.$or = [
        { title: { $regex: req.query.search, $options: 'i' } },
        { description: { $regex: req.query.search, $options: 'i' } }
      ];
    }

    const assignments = await Assignment.find(query)
      .populate('teacherId', 'firstName lastName email')
      .populate('classId', 'name section')
      .populate('subjectId', 'name')
      .skip(skip)
      .limit(limit)
      .sort({ dueDate: 1 });

    const total = await Assignment.countDocuments(query);

    res.json({
      assignments,
      page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get assignment by ID
// @route   GET /api/assignments/:id
// @access  Private
export const getAssignmentById = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id)
      .populate('teacherId', 'firstName lastName email')
      .populate('classId', 'name section')
      .populate('subjectId', 'name');

    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    // Get submission statistics
    const submissionStats = await Assignment.aggregate([
      {
        $match: { _id: assignment._id }
      },
      {
        $lookup: {
          from: 'submissions',
          localField: '_id',
          foreignField: 'assignmentId',
          as: 'submissions'
        }
      },
      {
        $project: {
          totalSubmissions: { $size: '$submissions' },
          submittedOnTime: {
            $size: {
              $filter: {
                input: '$submissions',
                as: 'submission',
                cond: { $lte: ['$submission.submittedAt', '$dueDate'] }
              }
            }
          },
          averageScore: { $avg: '$submissions.score' }
        }
      }
    ]);

    res.json({
      ...assignment.toObject(),
      statistics: submissionStats[0]
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update assignment
// @route   PUT /api/assignments/:id
// @access  Private/Teacher
export const updateAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);

    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    // Check if user is the assignment creator
    if (assignment.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: 'Not authorized to update this assignment'
      });
    }

    // Don't allow updating after submissions have started
    const hasSubmissions = await Assignment.aggregate([
      {
        $match: { _id: assignment._id }
      },
      {
        $lookup: {
          from: 'submissions',
          localField: '_id',
          foreignField: 'assignmentId',
          as: 'submissions'
        }
      },
      {
        $project: {
          submissionCount: { $size: '$submissions' }
        }
      }
    ]);

    if (hasSubmissions[0].submissionCount > 0 && 
        (req.body.maxMarks || req.body.dueDate)) {
      return res.status(400).json({
        message: 'Cannot update marks or due date after submissions have started'
      });
    }

    const updatedAssignment = await Assignment.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    )
      .populate('teacherId', 'firstName lastName email')
      .populate('classId', 'name section')
      .populate('subjectId', 'name');

    res.json(updatedAssignment);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete assignment
// @route   DELETE /api/assignments/:id
// @access  Private/Teacher
export const deleteAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);

    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    // Check if user is the assignment creator
    if (assignment.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: 'Not authorized to delete this assignment'
      });
    }

    // Don't allow deletion if submissions exist
    const hasSubmissions = await Assignment.aggregate([
      {
        $match: { _id: assignment._id }
      },
      {
        $lookup: {
          from: 'submissions',
          localField: '_id',
          foreignField: 'assignmentId',
          as: 'submissions'
        }
      },
      {
        $project: {
          submissionCount: { $size: '$submissions' }
        }
      }
    ]);

    if (hasSubmissions[0].submissionCount > 0) {
      return res.status(400).json({
        message: 'Cannot delete assignment after submissions have started'
      });
    }

    await assignment.remove();
    res.json({ message: 'Assignment removed' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Submit assignment
// @route   POST /api/assignments/:id/submit
// @access  Private/Student
export const submitAssignment = async (req, res) => {
  try {
    const { content, attachments } = req.body;
    const assignment = await Assignment.findById(req.params.id);

    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    // Verify student belongs to the class
    const student = await Student.findOne({
      _id: req.user._id,
      classId: assignment.classId,
      status: 'active'
    });

    if (!student) {
      return res.status(403).json({
        message: 'Not authorized to submit this assignment'
      });
    }

    // Check if past due date
    if (new Date() > assignment.dueDate) {
      return res.status(400).json({
        message: 'Assignment submission deadline has passed'
      });
    }

    // Create or update submission
    const submission = await Assignment.findOneAndUpdate(
      {
        assignmentId: assignment._id,
        studentId: req.user._id
      },
      {
        content,
        attachments,
        submittedAt: new Date()
      },
      { new: true, upsert: true }
    );

    res.json(submission);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Grade assignment submission
// @route   PUT /api/assignments/:id/grade/:studentId
// @access  Private/Teacher
export const gradeSubmission = async (req, res) => {
  try {
    const { score, feedback } = req.body;
    const assignment = await Assignment.findById(req.params.id);

    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    // Verify teacher created the assignment
    if (assignment.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: 'Not authorized to grade this assignment'
      });
    }

    // Update submission grade
    const submission = await Assignment.findOneAndUpdate(
      {
        assignmentId: assignment._id,
        studentId: req.params.studentId
      },
      {
        score,
        feedback,
        gradedAt: new Date(),
        gradedBy: req.user._id
      },
      { new: true }
    );

    if (!submission) {
      return res.status(404).json({ message: 'Submission not found' });
    }

    res.json(submission);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}; 