const mongoose = require("mongoose");

const AppointmentSchema = new mongoose.Schema(
  {
    patientName: String,
    phone: String,
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
    },
    slotId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Slot",
    },
    status: {
      type: String,
      enum: ["booked", "cancelled", "rescheduled"],
      default: "booked",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "Appointment",
  AppointmentSchema
);