// game.js
console.log("Starting server..."); // Add this log

const express = require("express");
const connection = require("./database"); // Import the database connection

const app = express();
app.use(express.json()); // Middleware to parse JSON requests

// Endpoint to add a new player
app.post("/addPlayer", (req, res) => {
  const { ingameName, totalScore } = req.body;

  const query = "INSERT INTO players (ingame_name, total_score) VALUES (?, ?)";
  connection.query(query, [ingameName, totalScore], (err, results) => {
    if (err) {
      console.error("Error inserting player:", err);
      return res.status(500).json({ error: "Error inserting player" });
    }
    res.status(200).json({ message: "Player added", results });
  });
});

// Endpoint to get the total score of a player
app.get("/getPlayerScore/:ingameName", (req, res) => {
  const ingameName = req.params.ingameName;

  const query = "SELECT total_score FROM players WHERE ingame_name = ?";
  connection.query(query, [ingameName], (err, results) => {
    if (err) {
      console.error("Error retrieving player score:", err);
      return res.status(500).json({ error: "Error retrieving player score" });
    }
    if (results.length > 0) {
      res.status(200).json({ totalScore: results[0].total_score });
    } else {
      res.status(404).json({ error: "Player not found" });
    }
  });
});

// Start the server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
