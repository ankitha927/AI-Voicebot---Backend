const express = require("express");

const {
  createDoctor,
  getDoctors,
  deleteDoctor,
  updateDoctor,
} = require(
  "../controllers/doctorController"
);

const router = express.Router();

router.post("/", createDoctor);

router.get("/", getDoctors);

router.delete("/:id", deleteDoctor);

router.put("/:id", updateDoctor);
module.exports = router;