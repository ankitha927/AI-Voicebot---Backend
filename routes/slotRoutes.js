const express = require("express");

const {
  createSlot,
  getSlots,
  getAvailableSlots,
} = require(
  "../controllers/slotController"
);

const router = express.Router();

router.post("/", createSlot);

router.get("/", getSlots);

router.get(
  "/available",
  getAvailableSlots
);

module.exports = router;