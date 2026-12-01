const multer = require("multer");
const { ApiError } = require("../utils/ApiError");

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const DOC_TYPES = [...IMAGE_TYPES, "application/pdf"];

const make = (allowed) => multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => (allowed.includes(file.mimetype) ? cb(null, true) : cb(new ApiError(400, "Unsupported file type. Use JPG, PNG, WebP" + (allowed === DOC_TYPES ? " or PDF." : ".")))),
});

module.exports = { imageUpload: make(IMAGE_TYPES), docUpload: make(DOC_TYPES) };
