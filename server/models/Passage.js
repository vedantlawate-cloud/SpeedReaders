import mongoose from 'mongoose';

const passageSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
    wordCount: {
      type: Number,
      default: 0,
    },
    lastWpm: {
      type: Number,
      default: 260,
    },
    lastPosition: {
      type: Number,
      default: 0,
    },
    highlightColor: {
      type: String,
      enum: ['red', 'green', 'blue'],
      default: 'red',
    },
  },
  { timestamps: true }
);

export default mongoose.model('Passage', passageSchema);
