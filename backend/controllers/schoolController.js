import School from '../models/School.js';
import Organization from '../models/Organization.js';

// @desc    Create new school
// @route   POST /api/schools
// @access  Private/SuperAdmin/OrgAdmin
export const createSchool = async (req, res) => {
  try {
    const {
      name,
      board,
      code,
      contactEmail,
      contactPhone,
      academicYearStart,
      academicYearEnd,
      address,
      city,
      state,
      pincode,
      organizationId
    } = req.body;

    // Check if organization exists and has not exceeded school limit
    const organization = await Organization.findById(organizationId);
    if (!organization) {
      return res.status(404).json({ message: 'Organization not found' });
    }

    // Count existing schools for this organization
    const schoolCount = await School.countDocuments({ organizationId });
    if (schoolCount >= organization.maxSchools) {
      return res.status(400).json({ 
        message: 'Organization has reached maximum school limit' 
      });
    }

    // Check if school code is unique within organization
    const schoolExists = await School.findOne({ 
      organizationId, 
      code 
    });
    if (schoolExists) {
      return res.status(400).json({ 
        message: 'School with this code already exists in the organization' 
      });
    }

    const school = await School.create({
      name,
      board,
      code,
      contactEmail,
      contactPhone,
      academicYearStart,
      academicYearEnd,
      address,
      city,
      state,
      pincode,
      organizationId
    });

    res.status(201).json(school);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all schools (filtered by organization for non-superadmin)
// @route   GET /api/schools
// @access  Private
export const getSchools = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let query = {};
    
    // If not superadmin, filter by organization
    if (req.user.role !== 'superadmin') {
      query.organizationId = req.user.organizationId;
    }

    // Add organization filter if provided
    if (req.query.organizationId) {
      query.organizationId = req.query.organizationId;
    }

    const schools = await School.find(query)
      .populate('organizationId', 'name')
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    const total = await School.countDocuments(query);

    res.json({
      schools,
      page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get school by ID
// @route   GET /api/schools/:id
// @access  Private
export const getSchoolById = async (req, res) => {
  try {
    const school = await School.findById(req.params.id)
      .populate('organizationId', 'name email');

    if (!school) {
      return res.status(404).json({ message: 'School not found' });
    }

    // Check if user has access to this school
    if (req.user.role !== 'superadmin' && 
        school.organizationId._id.toString() !== req.user.organizationId.toString()) {
      return res.status(403).json({ message: 'Not authorized to access this school' });
    }

    res.json(school);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update school
// @route   PUT /api/schools/:id
// @access  Private/SuperAdmin/OrgAdmin
export const updateSchool = async (req, res) => {
  try {
    const school = await School.findById(req.params.id);

    if (!school) {
      return res.status(404).json({ message: 'School not found' });
    }

    // Check if user has access to update this school
    if (req.user.role !== 'superadmin' && 
        school.organizationId.toString() !== req.user.organizationId.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this school' });
    }

    const updatedSchool = await School.findByIdAndUpdate(
      req.params.id,
      { ...req.body },
      { new: true, runValidators: true }
    );

    res.json(updatedSchool);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete school
// @route   DELETE /api/schools/:id
// @access  Private/SuperAdmin/OrgAdmin
export const deleteSchool = async (req, res) => {
  try {
    const school = await School.findById(req.params.id);

    if (!school) {
      return res.status(404).json({ message: 'School not found' });
    }

    // Check if user has access to delete this school
    if (req.user.role !== 'superadmin' && 
        school.organizationId.toString() !== req.user.organizationId.toString()) {
      return res.status(403).json({ message: 'Not authorized to delete this school' });
    }

    await school.remove();
    res.json({ message: 'School removed' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}; 