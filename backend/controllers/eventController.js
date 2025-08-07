import Event from '../models/Event.js';
import Class from '../models/Class.js';
import User from '../models/User.js';

// @desc    Create new calendar event
// @route   POST /api/events
// @access  Private
export const createEvent = async (req, res) => {
  try {
    const {
      title,
      description,
      start,
      end,
      allDay,
      category,
      location,
      visibility,
      visibleTo,
      targetAudience,
      reminders,
      attachments,
      recurring,
      color
    } = req.body;

    // Validate dates
    if (new Date(end) < new Date(start)) {
      return res.status(400).json({
        message: 'Event end date must be after start date'
      });
    }

    // Validate target audience classes if specified
    if (targetAudience?.classes?.length > 0) {
      const validClasses = await Class.find({ 
        _id: { $in: targetAudience.classes },
        schoolId: req.user.schoolId
      });
      if (validClasses.length !== targetAudience.classes.length) {
        return res.status(400).json({
          message: 'One or more invalid class IDs provided'
        });
      }
    }

    // Validate specific users if provided
    if (targetAudience?.specific?.length > 0) {
      const userIds = targetAudience.specific.map(s => s.userId);
      const validUsers = await User.find({ 
        _id: { $in: userIds },
        schoolId: req.user.schoolId
      });
      if (validUsers.length !== userIds.length) {
        return res.status(400).json({
          message: 'One or more invalid user IDs provided'
        });
      }
    }

    const event = await Event.create({
      title,
      description,
      start,
      end,
      allDay,
      category,
      location,
      organizer: req.user._id,
      visibility,
      visibleTo,
      targetAudience,
      reminders,
      attachments,
      recurring,
      color,
      schoolId: req.user.schoolId,
      academicYear: req.body.academicYear,
      metadata: {
        createdBy: req.user._id,
        lastModifiedBy: req.user._id,
        lastModifiedAt: new Date()
      }
    });

    const populatedEvent = await Event.findById(event._id)
      .populate('organizer', 'firstName lastName')
      .populate('targetAudience.classes', 'name section')
      .populate('targetAudience.specific.userId', 'firstName lastName role');

    res.status(201).json(populatedEvent);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all calendar events
// @route   GET /api/events
// @access  Private
export const getEvents = async (req, res) => {
  try {
    const {
      start,
      end,
      category,
      status,
      classId,
      view = 'month'
    } = req.query;

    let query = { schoolId: req.user.schoolId };

    // Date range filter
    if (start && end) {
      query.$or = [
        {
          start: { $gte: new Date(start), $lte: new Date(end) }
        },
        {
          end: { $gte: new Date(start), $lte: new Date(end) }
        },
        {
          $and: [
            { start: { $lte: new Date(start) } },
            { end: { $gte: new Date(end) } }
          ]
        }
      ];
    }

    // Category filter
    if (category) {
      query.category = category;
    }

    // Status filter
    if (status) {
      query.status = status;
    }

    // Class filter
    if (classId) {
      query['targetAudience.classes'] = classId;
    }

    // Visibility filter based on user role
    query.$or = [
      { visibility: 'public' },
      { visibleTo: req.user.role },
      { 'targetAudience.specific.userId': req.user._id }
    ];

    // If teacher, include their class events
    if (req.user.role === 'teacher' && req.user.classTeacher) {
      query.$or.push({ 'targetAudience.classes': req.user.classTeacher });
    }

    const events = await Event.find(query)
      .populate('organizer', 'firstName lastName')
      .populate('targetAudience.classes', 'name section')
      .populate('targetAudience.specific.userId', 'firstName lastName role')
      .sort({ start: 1 });

    // Process recurring events
    let processedEvents = [...events];
    events.forEach(event => {
      if (event.recurring.isRecurring && event.recurring.pattern) {
        const recurrences = generateRecurringEvents(event, new Date(start), new Date(end));
        processedEvents = [...processedEvents, ...recurrences];
      }
    });

    res.json(processedEvents);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get event by ID
// @route   GET /api/events/:id
// @access  Private
export const getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate('organizer', 'firstName lastName')
      .populate('targetAudience.classes', 'name section')
      .populate('targetAudience.specific.userId', 'firstName lastName role')
      .populate('metadata.createdBy', 'firstName lastName')
      .populate('metadata.lastModifiedBy', 'firstName lastName');

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check if user has access to the event
    const hasAccess = 
      event.visibility === 'public' ||
      event.visibleTo.includes(req.user.role) ||
      event.targetAudience.specific.some(s => s.userId.toString() === req.user._id.toString()) ||
      (req.user.role === 'teacher' && req.user.classTeacher && 
       event.targetAudience.classes.includes(req.user.classTeacher));

    if (!hasAccess) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json(event);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update event
// @route   PUT /api/events/:id
// @access  Private
export const updateEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check if user has permission to update
    if (event.organizer.toString() !== req.user._id.toString() && 
        req.user.role !== 'admin') {
      return res.status(403).json({
        message: 'Only event organizer or admin can update the event'
      });
    }

    // Validate target audience classes if being updated
    if (req.body.targetAudience?.classes?.length > 0) {
      const validClasses = await Class.find({ 
        _id: { $in: req.body.targetAudience.classes },
        schoolId: req.user.schoolId
      });
      if (validClasses.length !== req.body.targetAudience.classes.length) {
        return res.status(400).json({
          message: 'One or more invalid class IDs provided'
        });
      }
    }

    // Update metadata
    req.body.metadata = {
      ...event.metadata,
      lastModifiedBy: req.user._id,
      lastModifiedAt: new Date()
    };

    const updatedEvent = await Event.findByIdAndUpdate(
      req.params.id,
      { ...req.body },
      { new: true, runValidators: true }
    )
      .populate('organizer', 'firstName lastName')
      .populate('targetAudience.classes', 'name section')
      .populate('targetAudience.specific.userId', 'firstName lastName role')
      .populate('metadata.createdBy', 'firstName lastName')
      .populate('metadata.lastModifiedBy', 'firstName lastName');

    res.json(updatedEvent);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete event
// @route   DELETE /api/events/:id
// @access  Private
export const deleteEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check if user has permission to delete
    if (event.organizer.toString() !== req.user._id.toString() && 
        req.user.role !== 'admin') {
      return res.status(403).json({
        message: 'Only event organizer or admin can delete the event'
      });
    }

    await event.remove();
    res.json({ message: 'Event removed' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Helper function to generate recurring event instances
const generateRecurringEvents = (event, startDate, endDate) => {
  const recurrences = [];
  let currentDate = new Date(event.start);
  const eventDuration = event.end - event.start;

  while (currentDate <= endDate && 
         (!event.recurring.endDate || currentDate <= new Date(event.recurring.endDate))) {
    if (currentDate >= startDate) {
      recurrences.push({
        ...event.toObject(),
        _id: `${event._id}_${currentDate.getTime()}`,
        start: new Date(currentDate),
        end: new Date(currentDate.getTime() + eventDuration),
        isRecurrence: true,
        originalEventId: event._id
      });
    }

    // Calculate next occurrence based on pattern
    switch (event.recurring.pattern) {
      case 'daily':
        currentDate.setDate(currentDate.getDate() + (event.recurring.interval || 1));
        break;
      case 'weekly':
        currentDate.setDate(currentDate.getDate() + ((event.recurring.interval || 1) * 7));
        break;
      case 'monthly':
        currentDate.setMonth(currentDate.getMonth() + (event.recurring.interval || 1));
        break;
      case 'yearly':
        currentDate.setFullYear(currentDate.getFullYear() + (event.recurring.interval || 1));
        break;
    }
  }

  return recurrences;
}; 