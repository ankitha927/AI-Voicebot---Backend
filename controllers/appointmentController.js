const Appointment = require("../models/Appointment");
const Slot = require("../models/Slot");

exports.createAppointment = async (
  req,
  res
) => {
  try {
    const {
      patientName,
      phone,
      doctorId,
      slotId,
    } = req.body;

    const slot = await Slot.findById(slotId);

    if (!slot || !slot.available) {
      return res.status(400).json({
        message: "Slot unavailable",
      });
    }

    slot.available = false;
    await slot.save();

    const appointment =
      await Appointment.create({
        patientName,
        phone,
        doctorId,
        slotId,
      });

    res.status(201).json(appointment);
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
};

exports.getAppointments = async (
  req,
  res
) => {
  try {
    const appointments =
      await Appointment.find()
        .populate("doctorId")
        .populate("slotId");

    res.json(appointments);
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
};

exports.cancelAppointment = async (
  req,
  res
) => {
  try {
    const appointment =
      await Appointment.findById(
        req.params.id
      );

    if (!appointment) {
      return res.status(404).json({
        message: "Appointment not found",
      });
    }

    appointment.status = "cancelled";

    await appointment.save();

    const slot = await Slot.findById(
      appointment.slotId
    );

    if (slot) {
      slot.available = true;
      await slot.save();
    }

    res.json({
      message:
        "Appointment cancelled",
    });
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
};

exports.rescheduleAppointment = async (
  req,
  res
) => {
  try {

    const { slotId } = req.body;

    const appointment =
      await Appointment.findById(
        req.params.id
      );

    if (!appointment) {
      return res.status(404).json({
        message:
          "Appointment not found",
      });
    }

    const newSlot =
      await Slot.findById(slotId);

    if (
      !newSlot ||
      !newSlot.available
    ) {
      return res.status(400).json({
        message:
          "New slot unavailable",
      });
    }

    const oldSlot =
      await Slot.findById(
        appointment.slotId
      );

    if (oldSlot) {
      oldSlot.available = true;
      await oldSlot.save();
    }

    newSlot.available = false;
    await newSlot.save();

    appointment.slotId = slotId;
    appointment.status =
      "rescheduled";

    await appointment.save();

    res.json({
      message:
        "Appointment rescheduled successfully",
      appointment,
    });

  } catch (err) {

    res.status(500).json({
      error: err.message,
    });

  }
};