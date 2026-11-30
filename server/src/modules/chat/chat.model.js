const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  room: { type: String, required: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  content: { type: String, required: true },
  type: { type: String, enum: ['text', 'file', 'image'], default: 'text' },
  fileUrl: { type: String, default: '' },
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  isDeleted: { type: Boolean, default: false },
}, { timestamps: true });

// Indexes (each one serves a real query)
// chat history: find({ room }).sort({ createdAt: -1, _id: -1 }) with the ?before= cursor; also mark-as-read by room
messageSchema.index({ room: 1, createdAt: -1, _id: -1 });
// my conversations: the sender branch of the $or in getMyRooms
messageSchema.index({ sender: 1 });
// admin dashboard: messages per day (range on createdAt)
messageSchema.index({ createdAt: 1 });

module.exports = mongoose.model('Message', messageSchema);
