const mongoose = require('mongoose');
const validator = require('validator');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: [true, "Please provide your username"],
    trim: true,
    unique: true
  },
  email: {
    type: String,
    required: [true, 'Please provide your email'],
    unique: true,
    lowercase: true,
    validate: [validator.isEmail, 'Please provide a valid email']
  },
  password: {
    type: String,
    required: [true, 'Please provide a password'],
    minlength: 8,
    select: false
  },
  passwordConfirm: {
    type: String,
    required: [true, 'Please confirm your password'],
    validate: {
      validator: function (el) {
        return el === this.password;
      },
      message: 'Passwords do not match!'
    }
  },
  phoneNumber: {
    type: String,
    required: [true, 'Please provide your phone number'],
    minLength: 10,
    maxLength: 10,
    validate: {
      validator: function (value) {
        return validator.isMobilePhone(value, 'any', { strictMode: false });
      },
      message: props => `${props.value} is not a valid phone number!`
    }
  },
  fullName: {
    type: String,
    default: null
  },
  profilePhoto: {
    type: String,
    default: ''
  },
  bio: {
    type: String,
    default: null
  },
  gender: {
    type: String,
    enum: ['male', 'female'],
    required: true,
    trim: true
  },
  location: {
    type: String,
    default: null
  },
  birthday: {
    type: Date,
    default: null
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  twoFactorAuthentication: {
    type: Boolean,
    default: false
  },
  resetPasswordToken: {
    type: String
  },
  resetPasswordTokenExpires: Date,
  followersCount: {
    type: Number,
    default: 0
  },
  followingCount: {
    type: Number,
    default: 0
  },
  postCount: {
    type: Number,
    default: 0
  },
  lastSeen: Date,
  lastLogin: Date,
  privacy: {
    type: String,
    enum: ['public', 'private'],
    default: 'public'
  },
  likedPostCount: [{
    type: Number,
    default: 0
  }],
  commentCount: [{
    type: Number,
    default: 0
  }],
  savedPostCount: {
    type: Number,
    ref: 'Post'
  },
  notificationsCount: {
    type: Number,
    default: 0
  },
  unreadNotificationCount: {
    type: Number,
    default: 0
  },
  storyCount: {
    type: Number,
    default: 0
  },
  highlightCount: {
    type: Number,
    default: 0
  },
  accountCreatedAt: {
    type: Date,
    default: Date.now
  },
  accountUpdatedAt: {
    type: Date,
    default: Date.now
  },
  accountStatus: {
    type: String,
    enum: ['active', 'inactive', 'banned'],
    default: 'active'
  },
  blockedUsers: {
    type: [mongoose.Schema.Types.ObjectId],
    ref: 'User',
    default: []
  }
}, {
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
  versionKey: false
});

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  this.password = await bcrypt.hash(this.password, 12);

  this.passwordConfirm = undefined;
  next();
});

userSchema.pre(/^find/, function (next) {
  this.find({ accountStatus: { $ne: 'banned' } });
  next();
});

userSchema.pre('save', function (next) {
  if (!this.isModified('password') || this.isNew) return next();

  this.passwordChangedAt = Date.now() - 1000;
  next();
});

userSchema.methods.correctPassword = async function (candidatePassword, userPassword) {
  return await bcrypt.compare(candidatePassword, userPassword);
}

userSchema.methods.changedPasswordAfter = function (JWTTimestamp) {
  if (this.passwordChangedAt) {
    const changedTimestamp = parseInt(this.passwordChangedAt.getTime() / 1000, 10);

    return JWTTimestamp < changedTimestamp;
  }
  return false;
}

userSchema.methods.createPasswordResetToken = function () {
  const resetToken = crypto.randomBytes(32).toString('hex');

  this.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');

  this.resetPasswordTokenExpires = Date.now() + 10 * 60 * 1000;
  return resetToken;
}

userSchema.virtual('followers', {
  ref: 'Follow',
  foreignField: 'following',
  localField: '_id',
  count: true
});

userSchema.virtual('following', {
  ref: 'Follow',
  foreignField: 'follower',
  localField: '_id',
  count: true
});

userSchema.virtual('posts', {
  ref: 'Post',
  foreignField: 'userId',
  localField: '_id',
  justOne: false
});

userSchema.virtual('comments', {
  ref: 'Comment',
  foreignField: 'userId',
  localField: '_id',
  justOne: false
});

userSchema.virtual('likedPosts', {
  ref: 'Like',
  foreignField: 'userId',
  localField: '_id',
  justOne: false
});

userSchema.virtual('savedPosts', {
  ref: 'SavedPost',
  foreignField: 'userId',
  localField: '_id',
  justOne: false
});

userSchema.virtual('notifications', {
  ref: 'Notification',
  foreignField: 'user',
  localField: '_id',
  justOne: false,
  options: { sort: { createdAt: -1 } }
});

const User = mongoose.model('User', userSchema);
module.exports = User;