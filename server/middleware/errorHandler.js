export function errorHandler(err, _req, res, _next) {
  if (err?.code === 11000) {
    return res.status(409).json({ error: 'A record with that value already exists.' });
  }
  const status = err.status || 500;
  const message = status >= 500 ? 'Internal server error.' : err.message;
  if (status >= 500) {
    console.error('Server error:', err);
  }
  return res.status(status).json({ error: message });
}
