const mongoose = require("mongoose");

const candidateSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
    },

    lastName: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
    },

    skills: {
      type: [String],
      default: [],
    },

    gender: {
      type: String,
      enum: ["Male", "Female", "Other", ""],
      default: "",
    },

    profileImage: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    resume: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    resumeName: {
      type: String,
      default: "",
    },
  },

  {
    timestamps: true,
  },
);

candidateSchema.index({ email: 1, phone: 1 }, { unique: true });

module.exports = mongoose.model("Candidate", candidateSchema);
