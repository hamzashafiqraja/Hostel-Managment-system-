const { ApiError } = require("../utils/ApiError");

// validate(schema, "body" | "query" | "params")
const validate = (schema, source = "body") => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    return next(new ApiError(400, details[0] ? `${details[0].field ? details[0].field + ": " : ""}${details[0].message}` : "Invalid input.", details));
  }
  req[source] = result.data;
  next();
};

module.exports = validate;
