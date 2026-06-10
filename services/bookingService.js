const Doctor = require("../models/Doctor");
const Slot = require("../models/Slot");

async function findDoctorBySpecialty(
  specialty
) {
  return await Doctor.findOne({
    specialty: {
      $regex: specialty,
      $options: "i",
    },
  });
}

async function getAvailableSlot(
  doctorId
) {
  return await Slot.findOne({
    doctorId,
    available: true,
  });
}

module.exports = {
  findDoctorBySpecialty,
  getAvailableSlot,
};