const Conversation = require("../models/Conversation");
const Appointment = require("../models/Appointment");
const Slot = require("../models/Slot");
const Doctor = require("../models/Doctor");
console.log("Conversation =", Conversation);
console.log("Slot =", Slot);
console.log("Doctor =", Doctor);
const {
  extractIntent,
} = require("../services/geminiService");

const {
  findDoctorBySpecialty,
  getAvailableSlot,
} = require("../services/bookingService");

exports.chat = async (req, res) => {
  try {

    const { message, sessionId } = req.body;

    let conversation =
      await Conversation.findOne({
        sessionId,
      });

    if (!conversation) {
      conversation =
        await Conversation.create({
          sessionId,
          state: "idle",
          messages: [],
        });
    }

    const intent =
      await extractIntent(message);
    
      console.log(
  "User Message:",
  message
);

console.log(
  "Intent:",
  intent
);
    console.log("Intent:", intent);

    /*
    DOCTOR QUERY
    */

    if (
      intent.action ===
      "doctor_query"
    ) {

      const doctors =
        await Doctor.find();

      if (!doctors.length) {
        return res.json({
          reply:
            "No clinic data configured. Please contact support.",
        });
      }

      const doctorList =
        doctors
          .map(
            (d) =>
              `${d.name}, ${d.specialty}`
          )
          .join(". ");

      return res.json({
        reply:
          `Available doctors are ${doctorList}`,
      });
    }

    /*
    AVAILABILITY
    */

    if (
      intent.action ===
      "availability"
    ) {

      const slots =
        await Slot.find({
          available: true,
        }).populate(
          "doctorId"
        );

      if (!slots.length) {
        return res.json({
          reply:
            "No available slots found.",
        });
      }

      const slot = slots[0];

      return res.json({
        reply:
          `${slot.doctorId.name} is available on ${slot.date} at ${slot.time}`,
      });
    }

    /*
    BOOK WITHOUT SPECIALTY
    */

    if (
      intent.action ===
        "book" &&
      !intent.specialty
    ) {

      conversation.state =
        "awaiting_specialty";

      await conversation.save();

      return res.json({
        reply:
          "Which specialty would you like to consult?",
      });
    }

    /*
    SPECIALTY FOLLOW-UP
    */

    if (
      conversation.state ===
      "awaiting_specialty"
    ) {

      const doctor =
        await findDoctorBySpecialty(
          message
        );

      if (!doctor) {

        return res.json({
          reply:
            "No doctor found for that specialty.",
        });
      }

      const slot =
        await getAvailableSlot(
          doctor._id
        );

      if (!slot) {

        return res.json({
          reply:
            "No available slots found for this doctor.",
        });
      }

      conversation.state =
        "awaiting_confirmation";

      conversation.pendingBooking = {
        doctorId:
          doctor._id.toString(),

        slotId:
          slot._id.toString(),
      };

      await conversation.save();

      return res.json({
        reply:
          `Doctor ${doctor.name} is available on ${slot.date} at ${slot.time}. Would you like me to book it?`,
      });
    }

    /*
    BOOK WITH SPECIALTY
    */

    if (
      intent.action ===
      "book"
    ) {

      const doctor =
        await findDoctorBySpecialty(
          intent.specialty
        );

      if (!doctor) {

        return res.json({
          reply:
            "No doctor found for that specialty.",
        });
      }

      const slot =
        await getAvailableSlot(
          doctor._id
        );

      if (!slot) {

        return res.json({
          reply:
            "No available slots found.",
        });
      }

      conversation.state =
        "awaiting_confirmation";

      conversation.pendingBooking = {
        doctorId:
          doctor._id.toString(),

        slotId:
          slot._id.toString(),
      };

      await conversation.save();

      return res.json({
        reply:
          `Doctor ${doctor.name} is available on ${slot.date} at ${slot.time}. Would you like me to book it?`,
      });
    }

    /*
    CONFIRM BOOKING
    */

    if (
      intent.action ===
        "confirm" ||
      intent.confirmation ===
        "yes"
    ) {

      if (
        conversation.state !==
        "awaiting_confirmation"
      ) {

        return res.json({
          reply:
            "No pending booking found.",
        });
      }

      const slot =
        await Slot.findById(
          conversation
            .pendingBooking
            .slotId
        );

      if (
        !slot ||
        !slot.available
      ) {

        return res.json({
          reply:
            "Slot is no longer available.",
        });
      }

      slot.available = false;

      await slot.save();

      await Appointment.create({
        patientName:
          "Voice User",

        phone:
          "Not Provided",

        doctorId:
          conversation
            .pendingBooking
            .doctorId,

        slotId:
          conversation
            .pendingBooking
            .slotId,
      });

      conversation.state =
        "idle";

      conversation.pendingBooking =
        {};

      await conversation.save();

      return res.json({
        reply:
          "Your appointment has been booked successfully.",
      });
    }

    /*
    CANCEL
    */

    if (
      intent.action ===
      "cancel"
    ) {

      const appointment =
        await Appointment.findOne({
          status: "booked",
        }).sort({
          createdAt: -1,
        });

      if (!appointment) {

        return res.json({
          reply:
            "No active appointment found.",
        });
      }

      appointment.status =
        "cancelled";

      await appointment.save();

      const slot =
        await Slot.findById(
          appointment.slotId
        );

      if (slot) {

        slot.available =
          true;

        await slot.save();
      }

      return res.json({
        reply:
          "Appointment cancelled successfully.",
      });
    }

    /*
    RESCHEDULE
    */

    if (
      intent.action ===
      "reschedule"
    ) {

      const appointment =
        await Appointment.findOne({
          status: "booked",
        }).sort({
          createdAt: -1,
        });

      if (!appointment) {

        return res.json({
          reply:
            "No active appointment found.",
        });
      }

      const newSlot =
        await Slot.findOne({
          available: true,
        });

      if (!newSlot) {

        return res.json({
          reply:
            "No available slots found.",
        });
      }

      const oldSlot =
        await Slot.findById(
          appointment.slotId
        );

      if (oldSlot) {

        oldSlot.available =
          true;

        await oldSlot.save();
      }

      newSlot.available =
        false;

      await newSlot.save();

      appointment.slotId =
        newSlot._id;

      appointment.status =
        "rescheduled";

      await appointment.save();

      return res.json({
        reply:
          `Appointment rescheduled to ${newSlot.date} at ${newSlot.time}`,
      });
    }

    return res.json({
      reply:
        "I can help you book, cancel, reschedule appointments, check doctor availability and provide doctor information.",
    });

  } catch (err) {

    console.error(err);

    res.status(500).json({
      error: err.message,
    });
  }
};