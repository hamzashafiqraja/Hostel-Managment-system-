// File storage: Cloudinary when credentials exist, otherwise the local disk (clearly documented in README).
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const env = require("../config/env");

const ROOT = path.join(__dirname, "..", "..", "uploads");
const PUBLIC_DIR = path.join(ROOT, "public");
const PRIVATE_DIR = path.join(ROOT, "private");
[PUBLIC_DIR, PRIVATE_DIR].forEach((d) => fs.mkdirSync(d, { recursive: true }));

let cloudinary = null;
if (env.cloudinaryEnabled) {
  cloudinary = require("cloudinary").v2;
  cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true });
}

const extFor = (mime) => ({ "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "application/pdf": ".pdf" }[mime] || ".bin");

function uploadToCloudinary(buffer, options) {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(options, (err, result) => (err ? reject(err) : resolve(result))).end(buffer);
  });
}

// Public images (hostel / room / avatar / complaint photos).
async function saveImage(file, folder = "hostels") {
  if (cloudinary) {
    const r = await uploadToCloudinary(file.buffer, { folder: `mirpur-hostel/${folder}`, resource_type: "image" });
    return { url: r.secure_url, publicId: r.public_id };
  }
  const name = `${folder}-${crypto.randomBytes(8).toString("hex")}${extFor(file.mimetype)}`;
  await fs.promises.writeFile(path.join(PUBLIC_DIR, name), file.buffer);
  const base = env.PUBLIC_API_URL ? env.PUBLIC_API_URL.replace(/\/$/, "") : "";
  return { url: `${base}/uploads/${name}`, publicId: `local:${name}` };
}

async function deleteImage(publicId) {
  if (!publicId) return;
  try {
    if (publicId.startsWith("local:")) await fs.promises.unlink(path.join(PUBLIC_DIR, path.basename(publicId.slice(6))));
    else if (cloudinary) await cloudinary.uploader.destroy(publicId);
  } catch { /* already gone */ }
}

// Private documents (CNIC, ownership proofs...). Never served statically.
async function saveDocument(file) {
  if (cloudinary) {
    const r = await uploadToCloudinary(file.buffer, { folder: "mirpur-hostel/private-docs", resource_type: "auto", type: "authenticated" });
    return { storage: "cloudinary", path: r.public_id, resourceType: r.resource_type, format: r.format };
  }
  const name = `${crypto.randomBytes(12).toString("hex")}${extFor(file.mimetype)}`;
  await fs.promises.writeFile(path.join(PRIVATE_DIR, name), file.buffer);
  return { storage: "local", path: name };
}

function localDocPath(name) { return path.join(PRIVATE_DIR, path.basename(name)); }

function signedDocUrl(doc) {
  const isPdf = doc.mimeType === "application/pdf";
  return cloudinary.url(doc.path, { type: "authenticated", sign_url: true, secure: true, resource_type: isPdf ? "image" : "image", format: isPdf ? "pdf" : undefined });
}

module.exports = { saveImage, deleteImage, saveDocument, localDocPath, signedDocUrl, PUBLIC_DIR, usingCloudinary: !!cloudinary };
