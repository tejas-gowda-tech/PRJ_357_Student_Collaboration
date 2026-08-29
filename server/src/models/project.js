const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  title: { type: String, required: true },
  author: { type: String, required: true },
  status: { type: String, enum: ['Looking for Members', 'In Progress', 'Completed'], default: 'Looking for Members' },
  description: String,
  milestones: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Milestone' }],
  tasks: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Task' }],
  guideFeedback: [{
    date: { type: Date, default: Date.now },
    comment: String,
    rating: Number
  }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

module.exports = mongoose.model('Project', projectSchema);