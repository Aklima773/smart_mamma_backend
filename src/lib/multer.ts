
import multer from "multer";

const storage = multer.memoryStorage();

// Existing image and PDF upload
export const upload = multer({
  storage,
  limits: {
    fileSize: 9 * 1024 * 1024, // 5 MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new Error("Only JPG, PNG, WEBP and PDF files are allowed")
      );
    }
  },
});

// Educational session video upload
export const uploadSessionVideo = multer({
  storage,
  limits: {
    fileSize: 500 * 1024 * 1024, // 500 MB
  },
  fileFilter: (req, file, cb) => {

    // Validate video
    if (file.fieldname === "video") {
      const allowedVideoTypes = [
        "video/mp4",
        "video/webm",
        "video/quicktime",
      ];

      if (allowedVideoTypes.includes(file.mimetype)) {
        return cb(null, true);
      }

      return cb(
        new Error("Only MP4, WEBM and MOV video files are allowed")
      );
    }

    // Validate thumbnail
    if (file.fieldname === "thumbnail") {
      const allowedImageTypes = [
        "image/jpeg",
        "image/png",
        "image/webp",
      ];

      if (allowedImageTypes.includes(file.mimetype)) {
        return cb(null, true);
      }

      return cb(
        new Error("Only JPG, PNG and WEBP thumbnail files are allowed")
      );
    }

    return cb(new Error("Invalid file field"));
  },
});
