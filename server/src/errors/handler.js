export default function (error, _req, res, _next) {
  console.error(error);

  if (error.isJoi) {
    return res.status(422).json(error);
  }

  // The message of a plain Error is not enumerable, so it has to be added explicitly.
  return res.status(400).json({ ...error, name: error.name, message: error.message });
}
