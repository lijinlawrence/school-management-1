import Organization from '../models/Organization.js';

// @desc    Create new organization
// @route   POST /api/organizations
// @access  Private/SuperAdmin
export const createOrganization = async (req, res) => {
  try {
    const { name, email, phone, address, subdomain, plan, maxSchools } = req.body;

    const organizationExists = await Organization.findOne({ 
      $or: [{ email }, { subdomain }] 
    });

    if (organizationExists) {
      return res.status(400).json({ 
        message: 'Organization with this email or subdomain already exists' 
      });
    }

    const organization = await Organization.create({
      name,
      email,
      phone,
      address,
      subdomain,
      plan,
      maxSchools
    });

    res.status(201).json(organization);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all organizations
// @route   GET /api/organizations
// @access  Private/SuperAdmin
export const getOrganizations = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const organizations = await Organization.find()
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    const total = await Organization.countDocuments();

    res.json({
      organizations,
      page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get organization by ID
// @route   GET /api/organizations/:id
// @access  Private/SuperAdmin/OrgAdmin
export const getOrganizationById = async (req, res) => {
  try {
    const organization = await Organization.findById(req.params.id);

    if (!organization) {
      return res.status(404).json({ message: 'Organization not found' });
    }

    res.json(organization);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update organization
// @route   PUT /api/organizations/:id
// @access  Private/SuperAdmin/OrgAdmin
export const updateOrganization = async (req, res) => {
  try {
    const { name, email, phone, address, plan, maxSchools, isActive } = req.body;

    const organization = await Organization.findById(req.params.id);

    if (!organization) {
      return res.status(404).json({ message: 'Organization not found' });
    }

    // Check if email is being changed and is already in use
    if (email && email !== organization.email) {
      const emailExists = await Organization.findOne({ email });
      if (emailExists) {
        return res.status(400).json({ message: 'Email already in use' });
      }
    }

    organization.name = name || organization.name;
    organization.email = email || organization.email;
    organization.phone = phone || organization.phone;
    organization.address = address || organization.address;
    organization.plan = plan || organization.plan;
    organization.maxSchools = maxSchools || organization.maxSchools;
    organization.isActive = isActive !== undefined ? isActive : organization.isActive;

    const updatedOrganization = await organization.save();
    res.json(updatedOrganization);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete organization
// @route   DELETE /api/organizations/:id
// @access  Private/SuperAdmin
export const deleteOrganization = async (req, res) => {
  try {
    const organization = await Organization.findById(req.params.id);

    if (!organization) {
      return res.status(404).json({ message: 'Organization not found' });
    }

    await organization.remove();
    res.json({ message: 'Organization removed' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}; 