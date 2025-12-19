const mongoose = require('mongoose');

const viewSchema = new mongoose.Schema({
  storyId:{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Story',
    required: true
  },
  userId:{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  viewedAt:{
    type: Date,
    default: Date.now
  }
},{
  versionKey: false
});

const View = mongoose.model('View', viewSchema);
module.exports = View;