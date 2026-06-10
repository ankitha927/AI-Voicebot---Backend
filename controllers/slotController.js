const Slot = require("../models/Slot");

exports.createSlot = async (req, res) => {
  try {
    const slot = await Slot.create(req.body);

    res.status(201).json(slot);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getSlots = async (req, res) => {
  try {
    const slots = await Slot.find()
      .populate("doctorId");

    res.json(slots);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getAvailableSlots = async (req, res) => {
  try {
    const slots = await Slot.find({
      available: true,
    }).populate("doctorId");

    res.json(slots);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};