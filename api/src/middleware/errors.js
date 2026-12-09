const KB = 1024;
const MB = 1024 * KB;

// Fixed messages for the body-parser errors: the parser's own text echoes the request body. The
// size message names the limit of the parser that refused the body (100 kB JSON, 5 MB photo).
const CLIENT_MESSAGES = new Map([
  ["entity.parse.failed", () => "Request body is not valid JSON"],
  [
    "entity.too.large",
    ({ limit }) => `Request body is larger than ${formatLimit(limit)}`,
  ],
]);

// Whole MB from 1 MB up, else kB.
const formatLimit = (bytes) =>
  bytes >= MB ? `${Math.floor(bytes / MB)} MB` : `${Math.floor(bytes / KB)} kB`;

export function notFound(req, res) {
  const message = `Route ${req.method} ${req.path} does not exist`;
  res.status(404).json({ error: message });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    // Express's default handler closes the connection of a response already started.
    return next(error);
  }
  const status = isErrorStatus(error?.status) ? error.status : 500;
  if (status >= 500) {
    console.error(error); // the stack trace goes only to the server log
    return res.status(500).json({ error: "Internal server error" });
  }
  const message = CLIENT_MESSAGES.get(error.type)?.(error) ?? error.message;
  res.status(status).json({ error: message });
}

function isErrorStatus(status) {
  return Number.isInteger(status) && status >= 400 && status <= 599;
}
