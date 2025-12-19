const mongoose = require('mongoose');
const dotenv = require('dotenv');
const http = require('http');
const setUpWebSocket = require('./websocket');

dotenv.config({ path: './config.env' });

const app = require('./app');

const DB = process.env.DATABASE.replace('<PASSWORD>', process.env.DATABASE_PASSWORD);

//A function to initialize DataBase connection
const connectDB = async function () {
  try {
    (await mongoose.connect(DB));
    console.log("DataBase connection successful!");
  } catch (err) {
    console.log(err)
  }
}
connectDB();

const port = process.env.PORT;
const server = http.createServer(app);
setUpWebSocket(server);
server.listen(port, () => {
  console.log(`App running on port ${port}...`);
});

//UNHANDLED REJECTION
//closing the server and handling the app crash
process.on('unhandledRejection', err => {
  console.log('UNHANDLED REJECTION!!! SHUTTING DOWN THE APP...');
  server.close(() => {
    process.exit(1);
  });
});

//UNCAUGHT EXCEPTION
process.on('uncaughtException', err => {
  console.log('UNCAUGHT EXCEPTION!!! SHUTTING DOWN THE APP...');
  server.close(() => {
    process.exit(1);
  });
});

