const express = require("express");

const {
  createAppointment,
  getAppointments,
  cancelAppointment,
  rescheduleAppointment,
} = require(
  "../controllers/appointmentController"
);

const router = express.Router();

router.post("/", createAppointment);

router.get("/", getAppointments);

router.patch(
  "/cancel/:id",
  cancelAppointment
);

router.patch(
  "/reschedule/:id",
  rescheduleAppointment
);

module.exports = router;