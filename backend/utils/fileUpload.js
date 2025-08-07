import { v2 as cloudinary } from 'cloudinary';
import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Configure multer storage using cloudinary
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'school_management',
    allowed_formats: ['jpg', 'jpeg', 'png', 'pdf'],
    transformation: [
      { width: 500, height: 500, crop: 'limit' }, // Limit maximum dimensions
    ],
  },
});

// Create multer upload middleware
export const upload = multer({ storage: storage });

// Function to upload file to Cloudinary
export const uploadToCloudinary = async (file, folder = 'school_management') => {
  try {
    const result = await cloudinary.uploader.upload(file.path, {
      folder: folder,
      resource_type: 'auto',
    });

    // Generate thumbnail for images
    let thumbnail = null;
    if (result.resource_type === 'image') {
      thumbnail = cloudinary.url(result.public_id, {
        width: 150,
        height: 150,
        crop: 'fill',
        format: 'jpg',
      });
    }

    return {
      url: result.secure_url,
      publicId: result.public_id,
      uploadedAt: new Date(),
      thumbnail,
      metadata: {
        size: result.bytes,
        format: result.format,
        dimensions: {
          width: result.width,
          height: result.height,
        },
      },
    };
  } catch (error) {
    console.error('Error uploading to Cloudinary:', error);
    throw new Error('File upload failed');
  }
};

// Function to delete file from Cloudinary
export const deleteFromCloudinary = async (publicId) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    return result;
  } catch (error) {
    console.error('Error deleting from Cloudinary:', error);
    throw new Error('File deletion failed');
  }
}; 