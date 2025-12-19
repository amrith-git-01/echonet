const sharp = require('sharp');
const multer = require('multer');
const { S3Client, PutObjectCommand, ListObjectsV2Command, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const AppError = require('./../utils/appError');
const catchAsync = require('./../utils/catchAsync');
const User = require('../models/userModel');

// Configuring AWS S3
const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});

// Configure multer to use memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

//uploading profile photo 
exports.upload = catchAsync(async (req, res, next) => {
  upload.single('photo')(req, res, async (err) => {
    if (err) {
      return next(new AppError('File upload failed!', 400));
    }

    if (!req.file) {
      return next(new AppError('No file provided, please provide the file!', 400));
    }
    try {
      const listParams = {
        Bucket: process.env.AWS_BUCKET_NAME,
        Prefix: `ProfilePhotos/${req.user.id}/`,
        Delimiter: '/'
      }
      const listCommand = new ListObjectsV2Command(listParams);
      const listedObjects = await s3.send(listCommand);

      if (listedObjects.Contents.length > 0) {
        return next(new AppError('You have already uploaded the profile photo, if u want to modify please use the /modify route!', 400));
      }
    } catch (err) {
      console.log(err);
    }
    try {
      // Process image using sharp
      const processedImage = await sharp(req.file.buffer)
        .resize(800, 800)
        .toFormat('jpeg', { quality: 90 })
        .toBuffer();

      const uploadParams = {
        Bucket: process.env.AWS_BUCKET_NAME,
        Key: `ProfilePhotos/${req.user.id}/${Date.now()}_${req.file.originalname}`,
        Body: processedImage,
        ContentType: 'image/jpeg'
      };

      const command = new PutObjectCommand(uploadParams);
      const uploadResult = await s3.send(command);

      // Construct the URL for the uploaded image
      const profilePhotoUrl = `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${uploadParams.Key}`;

      // Update the user's profile photo URL in the database
      const user = await User.findById(req.user.id);

      if (!user) {
        return next(new AppError('User not found', 404));
      }
      user.accountUpdatedAt = new Date();
      user.profilePhoto = profilePhotoUrl;
      await user.save({ validateBeforeSave: false });

      res.status(200).json({
        status: 'success',
        message: 'Profile photo uploaded successfully!',
        data: {
          profilePhoto: profilePhotoUrl
        }
      });

    } catch (error) {
      return next(new AppError('Error uploading file to S3', 500));
    }
  });
});

exports.modify = catchAsync(async (req, res, next) => {
  await new Promise((resolve, reject) => {
    upload.single('photo')(req, res, (err) => {
      if (err) {
        reject(new AppError('File upload failed!', 400));
      }
      resolve();
    });
  });

  if (!req.file) {
    return next(new AppError('No file provided, please provide the file!', 400));
  }

  const listParams = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Prefix: `ProfilePhotos/${req.user.id}/`,
    Delimiter: '/',
  };
  const listCommand = new ListObjectsV2Command(listParams);
  const listedObjects = await s3.send(listCommand);

  if (!listedObjects.Contents || listedObjects.Contents.length === 0) {
    return next(
      new AppError(
        'You have not uploaded the profile photo yet, if you want to upload please use the /upload route!',
        400
      )
    );
  }

  const processedImage = await sharp(req.file.buffer)
    .resize(800, 800)
    .toFormat('jpeg', { quality: 90 })
    .toBuffer();

  const oldPhotoKey = listedObjects.Contents[0].Key;

  const uploadParams = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Key: oldPhotoKey,
    Body: processedImage,
    ContentType: 'image/jpeg',
    ACL: 'public-read'
  };

  const command = new PutObjectCommand(uploadParams);
  await s3.send(command);

  const profilePhotoUrl = `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${uploadParams.Key}`;

  const user = await User.findById(req.user.id);
  if (!user) {
    return next(new AppError('User not found', 404));
  }
  user.accountUpdatedAt = new Date();
  user.profilePhoto = profilePhotoUrl;
  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    status: 'success',
    message: 'Profile photo modified successfully!',
    data: {
      profilePhoto: profilePhotoUrl,
    },
  });
});

exports.remove = catchAsync(async (req, res, next) => {
  const listParams = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Prefix: `ProfilePhotos/${req.user.id}/`,
    Delimiter: '/',
  }

  const listCommand = new ListObjectsV2Command(listParams);
  const listedObjects = await s3.send(listCommand);

  if (!listedObjects.Contents || listedObjects.Contents.length === 0) {
    return next(new AppError('You have not uploaded a profile photo yet, Please use the /upload route to upload a profile photo!', 400));
  }

  const photoKey = listedObjects.Contents[0].Key;

  const deleteParams = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Key: photoKey
  }

  const deleteCommand = new DeleteObjectCommand(deleteParams);
  await s3.send(deleteCommand);

  const user = await User.findById(req.user.id);
  if (!user) {
    return next(new AppError('User not found', 404));
  }
  user.accountUpdatedAt = new Date();
  user.profilePhoto = null;
  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    status: 'success',
    message: 'Profile photo removed successfully!',
  });
});
