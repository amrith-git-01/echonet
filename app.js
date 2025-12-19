const path = require('path');
const express = require('express');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const AppError = require('./utils/appError');
const globalErrorHandler = require('./controllers/errorController');

//importing routes
const userRouter = require('./routes/userRoutes');
const followRouter = require('./routes/followRoutes');
const postRouter = require('./routes/postRoutes');
const storyRouter = require('./routes/storyRoutes');
const highlightRouter = require('./routes/highlightRoutes');
const messageRouter = require('./routes/messageRoutes');

//initialising express 
const app = express();

//serving static files
app.use(express.static(path.join(__dirname, 'public')));

//morgan package
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

//to parse the requests
app.use(express.json());

app.use(cookieParser());
app.use(cors());

app.use('/echo-net/api/v1/users', userRouter);
app.use('/echo-net/api/v1/follow', followRouter);
app.use('/echo-net/api/v1/posts', postRouter);
app.use('/echo-net/api/v1/story', storyRouter);
app.use('/echo-net/api/v1/highlights', highlightRouter);
app.use('/echo-net/api/v1/messages', messageRouter);

app.all('*', (req, res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404));
});

app.use(globalErrorHandler);

module.exports = app;
