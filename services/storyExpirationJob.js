const Bull = require('bull');
const Story = require('../models/storyModel');

const expirationQueue = new Bull('story-expiration-queue', {
  redis: { port: 6379, host: '127.0.0.1' },
});

exports.addStoryExpirationJob = (storyId) => {
  expirationQueue.add({ storyId }, { delay: 24 * 60 * 60 * 1000 });
};

expirationQueue.process(async (job) => {
  const { storyId } = job.data;
  const story = await Story.findById(storyId);
  if (!story) {
    return next(new AppError('No story found!', 400));
  }

  story.expired = true;
  await story.save();
});
