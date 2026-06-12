const Conversation = require("../models/Conversation");
const Appointment = require("../models/Appointment");
const Slot = require("../models/Slot");
const Doctor = require("../models/Doctor");

const { extractIntent } = require("../services/geminiService");
const { findDoctorBySpecialty, getAvailableSlot } = require("../services/bookingService");

exports.chat = async (req, res) => {
  try {
    const { message, sessionId } = req.body;

    let conversation = await Conversation.findOne({ sessionId });

    if (!conversation) {
      conversation = await Conversation.create({
        sessionId,
        state: "idle",
        messages: [],
      });
    }

    const intent = await extractIntent(message);

    console.log("User Message:", message);
    console.log("Intent:", intent);
    console.log("Conversation State:", conversation.state);

    // ─── HELP ────────────────────────────────────────────────────────────────

    if (intent.action === "help") {
      return res.json({
        reply:
          "I can help you book appointments, check doctor availability, show available specialists, cancel appointments and reschedule appointments. What would you like to do?",
      });
    }

    // ─── DOCTOR QUERY ────────────────────────────────────────────────────────
    // After listing doctors, set state to awaiting_specialty so the next
    // message (e.g. "Dentist") is handled as a specialty selection.

    if (intent.action === "doctor_query") {
      const doctors = await Doctor.find();

      if (!doctors.length) {
        return res.json({
          reply: "No clinic data configured. Please contact support.",
        });
      }

      const doctorList = doctors
        .map((d) => `Dr. ${d.name} - ${d.specialty}`)
        .join("\n");

      // FIX: set state so follow-up specialty message is handled correctly
      conversation.state = "awaiting_specialty";
      await conversation.save();

      return res.json({
        reply: `We currently have the following specialists available:\n\n${doctorList}\n\nWhich specialist would you like to consult?`,
      });
    }

    // ─── AVAILABILITY ────────────────────────────────────────────────────────
    // Show the next free slot and ask for confirmation. Set pendingBooking
    // so the follow-up "Yes" can actually create the appointment.

    if (intent.action === "availability") {
      const slots = await Slot.find({ available: true }).populate("doctorId");

      if (!slots.length) {
        return res.json({ reply: "No available slots found." });
      }

      const slot = slots[0];

      // FIX: save pendingBooking and set state so "Yes" works
      conversation.state = "awaiting_confirmation";
      conversation.pendingBooking = {
        doctorId: slot.doctorId._id.toString(),
        slotId: slot._id.toString(),
      };
      await conversation.save();

      return res.json({
        reply: `Dr. ${slot.doctorId.name}, a ${slot.doctorId.specialty}, is available on ${slot.date} at ${slot.time}. Would you like me to book this appointment?`,
      });
    }

    // ─── SPECIALTY FOLLOW-UP ─────────────────────────────────────────────────
    // Handles the reply after either "book appointment" (no specialty) or
    // "show doctors" — both set state to awaiting_specialty.

    if (conversation.state === "awaiting_specialty") {
      // Prefer the specialty Gemini extracted; fall back to raw message text
      const specialtyQuery = intent.specialty || message;

      const doctor = await findDoctorBySpecialty(specialtyQuery);

      if (!doctor) {
        return res.json({
          reply:
            "Sorry, I couldn't find a doctor for that specialty. Please try again — e.g. Cardiologist, Dentist, Dermatologist, or Neurologist.",
        });
      }

      const slot = await getAvailableSlot(doctor._id);

      if (!slot) {
        return res.json({
          reply: `No available slots found for ${doctor.name} right now.`,
        });
      }

      conversation.state = "awaiting_confirmation";
      conversation.pendingBooking = {
        doctorId: doctor._id.toString(),
        slotId: slot._id.toString(),
      };
      await conversation.save();

      return res.json({
        reply: `I found an available appointment with Dr. ${doctor.name} (${doctor.specialty}) on ${slot.date} at ${slot.time}. Would you like me to confirm this booking?`,
      });
    }

    // ─── BOOK WITHOUT SPECIALTY ───────────────────────────────────────────────

    if (intent.action === "book" && !intent.specialty) {
      conversation.state = "awaiting_specialty";
      await conversation.save();

      return res.json({
        reply:
          "We currently have Cardiologists, Dentists, Dermatologists and Neurologists available. Which specialist would you like to consult?",
      });
    }

    // ─── BOOK WITH SPECIALTY ──────────────────────────────────────────────────

    if (intent.action === "book" && intent.specialty) {
      const doctor = await findDoctorBySpecialty(intent.specialty);

      if (!doctor) {
        return res.json({ reply: "No doctor found for that specialty." });
      }

      const slot = await getAvailableSlot(doctor._id);

      if (!slot) {
        return res.json({ reply: "No available slots found for this doctor." });
      }

      conversation.state = "awaiting_confirmation";
      conversation.pendingBooking = {
        doctorId: doctor._id.toString(),
        slotId: slot._id.toString(),
      };
      await conversation.save();

      // FIX: ask for confirmation instead of saying "booked successfully" here
      return res.json({
        reply: `I found an available appointment with Dr. ${doctor.name} (${doctor.specialty}) on ${slot.date} at ${slot.time}. Would you like me to confirm this booking?`,
      });
    }

    // ─── CONFIRM BOOKING ──────────────────────────────────────────────────────

    if (intent.action === "confirm" || intent.confirmation === "yes") {
      if (conversation.state !== "awaiting_confirmation") {
        return res.json({ reply: "No pending booking found." });
      }

      const slot = await Slot.findById(conversation.pendingBooking.slotId);

      if (!slot || !slot.available) {
        return res.json({ reply: "Sorry, that slot is no longer available." });
      }

      slot.available = false;
      await slot.save();

      await Appointment.create({
        patientName: "Voice User",
        phone: "Not Provided",
        doctorId: conversation.pendingBooking.doctorId,
        slotId: conversation.pendingBooking.slotId,
      });

      conversation.state = "idle";
      conversation.pendingBooking = {};
      await conversation.save();

      return res.json({ reply: "Your appointment has been booked successfully. Is there anything else I can help you with?" });
    }

    // ─── CANCEL ───────────────────────────────────────────────────────────────

    if (intent.action === "cancel") {
      const appointment = await Appointment.findOne({ status: "booked" }).sort({ createdAt: -1 });

      if (!appointment) {
        return res.json({ reply: "No active appointment found to cancel." });
      }

      appointment.status = "cancelled";
      await appointment.save();

      const slot = await Slot.findById(appointment.slotId);
      if (slot) {
        slot.available = true;
        await slot.save();
      }

      return res.json({ reply: "Your appointment has been cancelled successfully." });
    }

    // ─── RESCHEDULE ───────────────────────────────────────────────────────────

    if (intent.action === "reschedule") {
      const appointment = await Appointment.findOne({ status: "booked" }).sort({ createdAt: -1 });

      if (!appointment) {
        return res.json({ reply: "No active appointment found to reschedule." });
      }

      const newSlot = await Slot.findOne({ available: true });

      if (!newSlot) {
        return res.json({ reply: "No available slots found for rescheduling." });
      }

      const oldSlot = await Slot.findById(appointment.slotId);
      if (oldSlot) {
        oldSlot.available = true;
        await oldSlot.save();
      }

      newSlot.available = false;
      await newSlot.save();

      appointment.slotId = newSlot._id;
      appointment.status = "rescheduled";
      await appointment.save();

      return res.json({
        reply: `Your appointment has been rescheduled to ${newSlot.date} at ${newSlot.time}.`,
      });
    }

    // ─── FALLBACK ─────────────────────────────────────────────────────────────

    return res.json({
      reply:
        "I can help you book, cancel, or reschedule appointments, check doctor availability, and provide doctor information. What would you like to do?",
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};