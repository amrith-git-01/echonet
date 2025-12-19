const mongoose = require('mongoose');

const savedPostSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  postId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Post',
    required: true
  },
  savedAt:{
    type: Date,
    default: Date.now
  }
},{
  versionKey: false
});

const SavedPost = mongoose.model('SavedPost', savedPostSchema);
module.exports = SavedPost;