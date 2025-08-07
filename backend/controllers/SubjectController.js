import Subject from '../models/Subject.js';
import Teacher from '../models/Teacher.js';
import Class from '../models/Class.js';
import { catchAsync } from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';

export const createSubject = catchAsync(async (req, res, next) => {
  // Check for duplicate subject code
  const existingSubject = await Subject.findOne({ 
    code: req.body.code,
    schoolId: req.body.schoolId 
  });
  
  if (existingSubject) {
    return next(new AppError('Subject code already exists', 400));
  }

  // Add metadata
  req.body.metadata = {
    createdBy: req.user._id,
    lastUpdatedBy: req.user._id,
    lastUpdatedAt: new Date()
  };

  const subject = await Subject.create(req.body);
  
  // Update assigned teachers' subjects array
  if (req.body.assignedTeachers && req.body.assignedTeachers.length > 0) {
    await Teacher.updateMany(
      { _id: { $in: req.body.assignedTeachers.map(t => t.teacherId) } },
      { $addToSet: { subjects: subject._id } }
    );
  }

  res.status(201).json({
    status: 'success',
    data: subject
  });
});

export const getAllSubjects = catchAsync(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const query = { schoolId: req.query.schoolId };

  // Apply filters
  if (req.query.status) query.status = req.query.status;
  if (req.query.category) query.category = req.query.category;
  if (req.query.type) query.type = req.query.type;
  if (req.query.class) {
    query['applicableClasses.class'] = req.query.class;
  }

  // Search by name or code
  if (req.query.search) {
    query.$or = [
      { name: { $regex: req.query.search, $options: 'i' } },
      { code: { $regex: req.query.search, $options: 'i' } }
    ];
  }

  const subjects = await Subject.find(query)
    .populate('assignedTeachers.teacherId', 'name email')
    .populate('applicableClasses.class', 'name grade')
    .skip(skip)
    .limit(limit)
    .sort(req.query.sort || '-createdAt');

  const total = await Subject.countDocuments(query);

  res.status(200).json({
    status: 'success',
    results: subjects.length,
    total,
    pages: Math.ceil(total / limit),
    currentPage: page,
    data: subjects
  });
});

export const getSubject = catchAsync(async (req, res, next) => {
  const subject = await Subject.findById(req.params.id)
    .populate('assignedTeachers.teacherId', 'name email')
    .populate('applicableClasses.class', 'name grade')
    .populate('metadata.createdBy', 'name')
    .populate('metadata.lastUpdatedBy', 'name');

  if (!subject) {
    return next(new AppError('Subject not found', 404));
  }

  // Get related data
  const [assignments, totalStudents] = await Promise.all([
    subject.populate('assignments'),
    subject.populate('totalStudents')
  ]);

  res.status(200).json({
    status: 'success',
    data: subject
  });
});

export const updateSubject = catchAsync(async (req, res, next) => {
  const subject = await Subject.findById(req.params.id);
  
  if (!subject) {
    return next(new AppError('Subject not found', 404));
  }

  // Check code uniqueness if being updated
  if (req.body.code && req.body.code !== subject.code) {
    const existingSubject = await Subject.findOne({ 
      code: req.body.code,
      schoolId: subject.schoolId,
      _id: { $ne: subject._id }
    });
    
    if (existingSubject) {
      return next(new AppError('Subject code already exists', 400));
    }
  }

  // Update metadata
  req.body.metadata = {
    ...subject.metadata,
    lastUpdatedBy: req.user._id,
    lastUpdatedAt: new Date()
  };

  // Handle teacher assignments
  if (req.body.assignedTeachers) {
    // Remove subject from old teachers
    const oldTeacherIds = subject.assignedTeachers.map(t => t.teacherId);
    await Teacher.updateMany(
      { _id: { $in: oldTeacherIds } },
      { $pull: { subjects: subject._id } }
    );

    // Add subject to new teachers
    const newTeacherIds = req.body.assignedTeachers.map(t => t.teacherId);
    await Teacher.updateMany(
      { _id: { $in: newTeacherIds } },
      { $addToSet: { subjects: subject._id } }
    );
  }

  const updatedSubject = await Subject.findByIdAndUpdate(
    req.params.id,
    req.body,
    {
      new: true,
      runValidators: true
    }
  ).populate('assignedTeachers.teacherId', 'name email');

  res.status(200).json({
    status: 'success',
    data: updatedSubject
  });
});

export const deleteSubject = catchAsync(async (req, res, next) => {
  const subject = await Subject.findById(req.params.id);
  
  if (!subject) {
    return next(new AppError('Subject not found', 404));
  }

  // Check if subject is assigned to any active classes
  const assignedClasses = await Class.find({
    'subjects.subject': subject._id,
    status: 'active'
  });

  if (assignedClasses.length > 0) {
    return next(new AppError(
      'Cannot delete subject as it is assigned to active classes',
      400
    ));
  }

  // Remove subject from teachers
  await Teacher.updateMany(
    { subjects: subject._id },
    { $pull: { subjects: subject._id } }
  );

  // Soft delete by updating status
  subject.status = 'inactive';
  await subject.save();

  res.status(204).json({
    status: 'success',
    data: null
  });
});

export const getSubjectStats = catchAsync(async (req, res) => {
  const subjectId = req.params.id;
  const academicYear = req.query.academicYear;

  const [subject, assignmentStats] = await Promise.all([
    Subject.findById(subjectId)
      .populate('totalStudents')
      .populate({
        path: 'assignments',
        match: { academicYear }
      }),
    Subject.aggregate([
      { $match: { _id: mongoose.Types.ObjectId(subjectId) } },
      {
        $lookup: {
          from: 'assignments',
          localField: '_id',
          foreignField: 'subjectId',
          as: 'assignments'
        }
      },
      {
        $unwind: '$assignments'
      },
      {
        $group: {
          _id: null,
          totalAssignments: { $sum: 1 },
          avgScore: { $avg: '$assignments.averageScore' },
          completionRate: { 
            $avg: {
              $divide: [
                '$assignments.submissionsReceived',
                '$assignments.totalStudents'
              ]
            }
          }
        }
      }
    ])
  ]);

  if (!subject) {
    return next(new AppError('Subject not found', 404));
  }

  const stats = {
    totalTeachers: subject.assignedTeachers.length,
    totalStudents: subject.totalStudents,
    totalHours: subject.calculateTotalHours(),
    assignments: {
      total: assignmentStats[0]?.totalAssignments || 0,
      averageScore: assignmentStats[0]?.avgScore || 0,
      completionRate: assignmentStats[0]?.completionRate || 0
    }
  };

  res.status(200).json({
    status: 'success',
    data: stats
  });
});

export const getSubjectResources = catchAsync(async (req, res, next) => {
  const subject = await Subject.findById(req.params.id)
    .select('resources')
    .populate('resources.uploadedBy', 'name');

  if (!subject) {
    return next(new AppError('Subject not found', 404));
  }

  res.status(200).json({
    status: 'success',
    data: subject.resources
  });
});

export const addSubjectResource = catchAsync(async (req, res, next) => {
  const subject = await Subject.findById(req.params.id);
  
  if (!subject) {
    return next(new AppError('Subject not found', 404));
  }

  const resource = {
    ...req.body,
    uploadedBy: req.user._id,
    uploadedAt: new Date()
  };

  subject.resources.push(resource);
  subject.metadata.lastUpdatedBy = req.user._id;
  subject.metadata.lastUpdatedAt = new Date();

  await subject.save();

  res.status(201).json({
    status: 'success',
    data: resource
  });
});

export const removeSubjectResource = catchAsync(async (req, res, next) => {
  const subject = await Subject.findById(req.params.id);
  
  if (!subject) {
    return next(new AppError('Subject not found', 404));
  }

  subject.resources = subject.resources.filter(
    r => r._id.toString() !== req.params.resourceId
  );
  
  subject.metadata.lastUpdatedBy = req.user._id;
  subject.metadata.lastUpdatedAt = new Date();

  await subject.save();

  res.status(204).json({
    status: 'success',
    data: null
  });
}); 