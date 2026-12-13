function sendWriteError(res, err) {
  if (err.name === "ValidationError" || err.name === "CastError") {
    return res.status(400).json({ message: err.message });
  }
  if (err.code === 11000) {
    return res.status(409).json({ message: "A record with those details already exists" });
  }
  console.error(err);
  return res.status(500).json({ message: "Something went wrong" });
}

module.exports = sendWriteError;