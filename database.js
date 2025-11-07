// database.js
const mysql = require("mysql2");

// Create a connection to the database
const connection = mysql.createConnection({
  host: "localhost", // Database host (localhost for local MySQL)
  user: "root", // MySQL username (default: root)
  password: "your_password", // Replace with your actual MySQL password
  database: "math_quest_game", // The database you created
});

// Connect to MySQL
connection.connect((err) => {
  if (err) {
    console.error("Error connecting to MySQL: " + err.stack);
    return;
  }
  console.log("Connected to MySQL as id " + connection.threadId);
});

module.exports = connection;
