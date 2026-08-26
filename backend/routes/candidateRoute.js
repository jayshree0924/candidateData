const express = require("express");
const router = express.Router();

const multer = require("multer");
const mongoose = require("mongoose");

const Candidate = require("../models/Candidate");

const { getGridFSBucket } = require("../config/gridfs");

const upload = multer({
  storage: multer.memoryStorage(),
});

const uploadFileToGridFS = (file) => {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve(null);
      return;
    }

    const bucket = getGridFSBucket();

    const uploadStream = bucket.openUploadStream(file.originalname, {
      contentType: file.mimetype,
    });

    uploadStream.end(file.buffer);

    uploadStream.on("finish", () => {
      resolve(uploadStream.id);
    });

    uploadStream.on("error", (error) => {
      reject(error);
    });
  });
};

router.post(
  "/",

  upload.fields([
    {
      name: "profileImage",
      maxCount: 1,
    },
    {
      name: "resume",
      maxCount: 1,
    },
  ]),

  async (req, res) => {
    try {
      console.log("REQ.BODY:", req.body);
      console.log("REQ.FILES:", req.files);

      const { firstName, lastName, email, phone, gender, skills, resumeName } =
        req.body;

      if (!firstName || !lastName || !email || !phone) {
        return res.status(400).json({
          message: "First name, last name, email and phone are required.",
        });
      }

      let parsedSkills = [];

      try {
        parsedSkills = skills ? JSON.parse(skills) : [];
      } catch (error) {
        parsedSkills = [];
      }

      const profileImageFile = req.files?.profileImage?.[0] || null;

      const resumeFile = req.files?.resume?.[0] || null;

      console.log("Profile image:", profileImageFile);

      console.log("Resume:", resumeFile);

      let profileImageId = null;
      let resumeId = null;

      if (profileImageFile) {
        profileImageId = await uploadFileToGridFS(profileImageFile);
      }

      if (resumeFile) {
        resumeId = await uploadFileToGridFS(resumeFile);
      }

      const existingCandidate = await Candidate.findOne({
        email: email.toLowerCase(),

        phone: phone,
      });

      if (existingCandidate) {
        existingCandidate.firstName = firstName;

        existingCandidate.lastName = lastName;

        existingCandidate.skills = parsedSkills;

        existingCandidate.gender = gender || "";

        if (profileImageId) {
          existingCandidate.profileImage = profileImageId;
        }

        if (resumeId) {
          existingCandidate.resume = resumeId;
          existingCandidate.resumeName = resumeName || "";
        }

        const updatedCandidate = await existingCandidate.save();

        return res.status(200).json({
          message: "Candidate profile updated successfully.",

          candidate: updatedCandidate,
        });
      }

      const newCandidate = new Candidate({
        firstName,
        lastName,
        email: email.toLowerCase(),
        phone,
        skills: parsedSkills,
        gender: gender || "",
        profileImage: profileImageId,
        resume: resumeId,
        resumeName: resumeName || "",
      });

      const savedCandidate = await newCandidate.save();

      return res.status(201).json({

        message: "Candidate profile created successfully.",

        candidate: savedCandidate,
      });
    } catch (error) {
      console.error("Candidate save error:", error);

      return res.status(500).json({
        message: "Failed to save candidate profile.",

        error: error.message,
      });
    }
  },
);

router.get("/", async (req, res) => {
  try {
    const { email, phone } = req.query;

    if (!email || !phone) {
      return res.status(400).json({
        message: "Email and phone are required.",
      });
    }

    const candidate = await Candidate.findOne({
      email: email.toLowerCase(),
      phone: phone,
    });

    if (!candidate) {
      return res.status(404).json({
        message: "Candidate not found.",
      });
    }

    return res.status(200).json({
      candidate,
    });
  } catch (error) {
    console.error("Candidate fetch error:", error);

    return res.status(500).json({
      message: "Failed to fetch candidate.",

      error: error.message,
    });
  }
});

router.get("/image/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid image ID.",
      });
    }

    const bucket = getGridFSBucket();

    const fileId = new mongoose.Types.ObjectId(id);

    const files = await bucket
      .find({
        _id: fileId,
      })
      .toArray();

    if (!files.length) {
      return res.status(404).json({
        message: "Profile image not found.",
      });
    }

    const file = files[0];

    res.set("Content-Type", file.contentType || "application/octet-stream");

    res.set("Content-Disposition", `inline; filename="${file.filename}"`);

    const downloadStream = bucket.openDownloadStream(fileId);

    downloadStream.on("error", (error) => {
      console.error("Image download error:", error);

      if (!res.headersSent) {
        res.status(500).json({
          message: "Failed to retrieve profile image.",
        });
      }
    });

    downloadStream.pipe(res);
  } catch (error) {
    console.error("Profile image retrieval error:", error);

    return res.status(500).json({
      message: "Failed to retrieve profile image.",
      error: error.message,
    });
  }
});

router.get("/resume/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid resume ID.",
      });
    }

    const bucket = getGridFSBucket();

    const fileId = new mongoose.Types.ObjectId(id);

    const files = await bucket
      .find({
        _id: fileId,
      })
      .toArray();

    if (!files.length) {
      return res.status(404).json({
        message: "Resume not found.",
      });
    }

    const file = files[0];

    res.set("Content-Type", file.contentType || "application/octet-stream");

    res.set("Content-Disposition", `inline; filename="${file.filename}"`);

    const downloadStream = bucket.openDownloadStream(fileId);

    downloadStream.on("error", (error) => {
      console.error("Resume download error:", error);

      if (!res.headersSent) {
        res.status(500).json({
          message: "Failed to retrieve resume.",
        });
      }
    });

    downloadStream.pipe(res);
  } catch (error) {
    console.error("Resume retrieval error:", error);

    return res.status(500).json({
      message: "Failed to retrieve resume.",

      error: error.message,
    });
  }
});

router.get("/files/:id", async (req, res) => {
  try {
    const fileId = req.params.id;

    // Check whether the ID is valid
    if (!mongoose.Types.ObjectId.isValid(fileId)) {
      return res.status(400).json({
        message: "Invalid file ID",
      });
    }

    const bucket = getGridFSBucket();

    const _id = new mongoose.Types.ObjectId(fileId);

    // Find file information
    const files = await bucket.find({ _id }).toArray();

    if (!files || files.length === 0) {
      return res.status(404).json({
        message: "File not found",
      });
    }

    const file = files[0];

    // Tell browser what type of file it is
    res.set("Content-Type", file.contentType || "application/octet-stream");

    // Display the file in browser instead of downloading it
    res.set("Content-Disposition", `inline; filename="${file.filename}"`);

    const downloadStream = bucket.openDownloadStream(_id);

    downloadStream.on("error", (error) => {
      console.error("File download error:", error);

      if (!res.headersSent) {
        res.status(500).json({
          message: "Failed to retrieve file",
        });
      }
    });

    downloadStream.pipe(res);
  } catch (error) {
    console.error("File retrieval error:", error);

    res.status(500).json({
      message: "Failed to retrieve file",
      error: error.message,
    });
  }
});

module.exports = router;
