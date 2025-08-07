import Transport from '../models/Transport.js';
import Route from '../models/Route.js';
import Student from '../models/Student.js';
import Driver from '../models/Driver.js';

// @desc    Create new transport vehicle
// @route   POST /api/transport/vehicles
// @access  Private/Admin
export const createVehicle = async (req, res) => {
  try {
    const {
      vehicleNumber,
      vehicleType,
      capacity,
      driverId,
      insuranceDetails,
      maintenanceSchedule,
      fuelType,
      gpsDeviceId
    } = req.body;

    // Validate driver
    const driver = await Driver.findById(driverId);
    if (!driver) {
      return res.status(404).json({ message: 'Driver not found' });
    }

    // Check if vehicle number already exists
    const vehicleExists = await Transport.findOne({
      vehicleNumber,
      schoolId: req.user.schoolId
    });

    if (vehicleExists) {
      return res.status(400).json({
        message: 'Vehicle with this number already exists'
      });
    }

    const vehicle = await Transport.create({
      vehicleNumber,
      vehicleType,
      capacity,
      driverId,
      insuranceDetails,
      maintenanceSchedule,
      fuelType,
      gpsDeviceId,
      schoolId: req.user.schoolId,
      status: 'active'
    });

    res.status(201).json(vehicle);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all vehicles
// @route   GET /api/transport/vehicles
// @access  Private
export const getVehicles = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let query = { schoolId: req.user.schoolId };

    // Apply filters
    if (req.query.status) query.status = req.query.status;
    if (req.query.vehicleType) query.vehicleType = req.query.vehicleType;
    if (req.query.fuelType) query.fuelType = req.query.fuelType;

    // Search by vehicle number
    if (req.query.search) {
      query.vehicleNumber = { $regex: req.query.search, $options: 'i' };
    }

    const vehicles = await Transport.find(query)
      .populate('driverId', 'firstName lastName phoneNumber licenseNumber')
      .skip(skip)
      .limit(limit)
      .sort({ vehicleNumber: 1 });

    const total = await Transport.countDocuments(query);

    res.json({
      vehicles,
      page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get vehicle by ID
// @route   GET /api/transport/vehicles/:id
// @access  Private
export const getVehicleById = async (req, res) => {
  try {
    const vehicle = await Transport.findById(req.params.id)
      .populate('driverId', 'firstName lastName phoneNumber licenseNumber')
      .populate({
        path: 'routes',
        populate: {
          path: 'stops.students',
          select: 'firstName lastName admissionNumber'
        }
      });

    if (!vehicle) {
      return res.status(404).json({ message: 'Vehicle not found' });
    }

    // Get vehicle statistics
    const stats = {
      totalStudents: await Student.countDocuments({
        transportRoute: { $in: vehicle.routes },
        status: 'active'
      }),
      totalRoutes: vehicle.routes.length,
      maintenanceStatus: checkMaintenanceStatus(vehicle.maintenanceSchedule),
      fuelEfficiency: calculateFuelEfficiency(vehicle.fuelLogs)
    };

    res.json({
      ...vehicle.toObject(),
      stats
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update vehicle
// @route   PUT /api/transport/vehicles/:id
// @access  Private/Admin
export const updateVehicle = async (req, res) => {
  try {
    const vehicle = await Transport.findById(req.params.id);

    if (!vehicle) {
      return res.status(404).json({ message: 'Vehicle not found' });
    }

    // Validate driver if being updated
    if (req.body.driverId) {
      const driver = await Driver.findById(req.body.driverId);
      if (!driver) {
        return res.status(404).json({ message: 'Driver not found' });
      }
    }

    const updatedVehicle = await Transport.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('driverId', 'firstName lastName phoneNumber licenseNumber');

    res.json(updatedVehicle);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete vehicle
// @route   DELETE /api/transport/vehicles/:id
// @access  Private/Admin
export const deleteVehicle = async (req, res) => {
  try {
    const vehicle = await Transport.findById(req.params.id);

    if (!vehicle) {
      return res.status(404).json({ message: 'Vehicle not found' });
    }

    // Check if vehicle is assigned to any active routes
    const hasActiveRoutes = await Route.exists({
      vehicle: vehicle._id,
      status: 'active'
    });

    if (hasActiveRoutes) {
      return res.status(400).json({
        message: 'Cannot delete vehicle assigned to active routes'
      });
    }

    await vehicle.remove();
    res.json({ message: 'Vehicle removed' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Create transport route
// @route   POST /api/transport/routes
// @access  Private/Admin
export const createRoute = async (req, res) => {
  try {
    const {
      name,
      vehicleId,
      stops,
      startTime,
      estimatedDuration,
      type // 'pickup' or 'drop'
    } = req.body;

    // Validate vehicle
    const vehicle = await Transport.findById(vehicleId);
    if (!vehicle) {
      return res.status(404).json({ message: 'Vehicle not found' });
    }

    // Validate students at each stop
    for (const stop of stops) {
      const students = await Student.find({
        _id: { $in: stop.students },
        status: 'active'
      });

      if (students.length !== stop.students.length) {
        return res.status(400).json({
          message: 'One or more invalid student IDs provided'
        });
      }
    }

    const route = await Route.create({
      name,
      vehicle: vehicleId,
      stops,
      startTime,
      estimatedDuration,
      type,
      schoolId: req.user.schoolId,
      status: 'active'
    });

    // Add route to vehicle's routes array
    await Transport.findByIdAndUpdate(vehicleId, {
      $push: { routes: route._id }
    });

    // Update students' transport route
    const allStudents = stops.reduce((acc, stop) => [...acc, ...stop.students], []);
    await Student.updateMany(
      { _id: { $in: allStudents } },
      { transportRoute: route._id }
    );

    const populatedRoute = await Route.findById(route._id)
      .populate('vehicle', 'vehicleNumber vehicleType')
      .populate({
        path: 'stops.students',
        select: 'firstName lastName admissionNumber'
      });

    res.status(201).json(populatedRoute);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all routes
// @route   GET /api/transport/routes
// @access  Private
export const getRoutes = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let query = { schoolId: req.user.schoolId };

    // Apply filters
    if (req.query.type) query.type = req.query.type;
    if (req.query.status) query.status = req.query.status;
    if (req.query.vehicleId) query.vehicle = req.query.vehicleId;

    const routes = await Route.find(query)
      .populate('vehicle', 'vehicleNumber vehicleType')
      .populate({
        path: 'stops.students',
        select: 'firstName lastName admissionNumber',
        options: { limit: 5 } // Preview of first 5 students per stop
      })
      .skip(skip)
      .limit(limit)
      .sort({ name: 1 });

    const total = await Route.countDocuments(query);

    res.json({
      routes,
      page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update route
// @route   PUT /api/transport/routes/:id
// @access  Private/Admin
export const updateRoute = async (req, res) => {
  try {
    const route = await Route.findById(req.params.id);

    if (!route) {
      return res.status(404).json({ message: 'Route not found' });
    }

    // If vehicle is being changed
    if (req.body.vehicleId && req.body.vehicleId !== route.vehicle.toString()) {
      // Remove route from old vehicle
      await Transport.findByIdAndUpdate(route.vehicle, {
        $pull: { routes: route._id }
      });

      // Add route to new vehicle
      await Transport.findByIdAndUpdate(req.body.vehicleId, {
        $push: { routes: route._id }
      });
    }

    // If stops are being updated
    if (req.body.stops) {
      // Validate students
      for (const stop of req.body.stops) {
        const students = await Student.find({
          _id: { $in: stop.students },
          status: 'active'
        });

        if (students.length !== stop.students.length) {
          return res.status(400).json({
            message: 'One or more invalid student IDs provided'
          });
        }
      }

      // Update students' transport route
      const oldStudents = route.stops.reduce((acc, stop) => [...acc, ...stop.students], []);
      const newStudents = req.body.stops.reduce((acc, stop) => [...acc, ...stop.students], []);

      // Remove route from students no longer in the route
      await Student.updateMany(
        {
          _id: { $in: oldStudents },
          _id: { $nin: newStudents }
        },
        { $unset: { transportRoute: 1 } }
      );

      // Add route to new students
      await Student.updateMany(
        { _id: { $in: newStudents } },
        { transportRoute: route._id }
      );
    }

    const updatedRoute = await Route.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    )
      .populate('vehicle', 'vehicleNumber vehicleType')
      .populate({
        path: 'stops.students',
        select: 'firstName lastName admissionNumber'
      });

    res.json(updatedRoute);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete route
// @route   DELETE /api/transport/routes/:id
// @access  Private/Admin
export const deleteRoute = async (req, res) => {
  try {
    const route = await Route.findById(req.params.id);

    if (!route) {
      return res.status(404).json({ message: 'Route not found' });
    }

    // Remove route from vehicle
    await Transport.findByIdAndUpdate(route.vehicle, {
      $pull: { routes: route._id }
    });

    // Remove route from students
    await Student.updateMany(
      { transportRoute: route._id },
      { $unset: { transportRoute: 1 } }
    );

    await route.remove();
    res.json({ message: 'Route removed' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Helper functions
const checkMaintenanceStatus = (schedule) => {
  const lastMaintenance = new Date(schedule.lastMaintenanceDate);
  const nextMaintenance = new Date(schedule.nextMaintenanceDate);
  const today = new Date();

  if (today > nextMaintenance) {
    return 'overdue';
  } else if (today > new Date(nextMaintenance.setDate(nextMaintenance.getDate() - 7))) {
    return 'due-soon';
  }
  return 'ok';
};

const calculateFuelEfficiency = (fuelLogs) => {
  if (!fuelLogs || fuelLogs.length < 2) return null;

  const recentLogs = fuelLogs.slice(-5); // Last 5 logs
  let totalEfficiency = 0;

  for (let i = 1; i < recentLogs.length; i++) {
    const distanceCovered = recentLogs[i].odometer - recentLogs[i-1].odometer;
    const fuelConsumed = recentLogs[i].fuelAmount;
    totalEfficiency += distanceCovered / fuelConsumed;
  }

  return totalEfficiency / (recentLogs.length - 1);
}; 