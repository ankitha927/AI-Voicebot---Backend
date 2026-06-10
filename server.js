require("dotenv").config();

const express = require("express");
const cors = require("cors");

const connectDB = require("./config/db");

const doctorRoutes = require("./routes/doctorRoutes");
const slotRoutes = require("./routes/slotRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const chatRoutes = require("./routes/chatRoutes");

const app = express();

connectDB();

console.log("doctorRoutes:", typeof doctorRoutes);
console.log("slotRoutes:", typeof slotRoutes);
console.log("appointmentRoutes:", typeof appointmentRoutes);
console.log("chatRoutes:", typeof chatRoutes);
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Medical Assistant Backend is running");
});


app.use("/api/doctors", doctorRoutes);
app.use("/api/slots", slotRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/chat", chatRoutes);

app.listen(process.env.PORT, () => {
  console.log(`Server running on ${process.env.PORT}`);
});