const mongoose = require("mongoose");

const ConversationSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    unique: true,
  },

  state: {
    type: String,
    default: "idle",
  },

  pendingBooking: {
    doctorId: String,
    slotId: String,
  },

  messages: [
    {
      role: String,
      content: String,
    },
  ],
});

module.exports = mongoose.model(
  "Conversation",
  ConversationSchema
);