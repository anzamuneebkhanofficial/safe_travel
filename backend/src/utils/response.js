export function sendSuccess(res, data, statusCode = 200) {
  return res.status(statusCode).json({
    ok: true,
    data,
    meta: {
      requestId: res.req.id,
      time: new Date().toISOString(),
    },
  });
}

export function sendError(res, statusCode, code, message, fields = undefined) {
  const error = { code, message };
  if (fields) error.fields = fields;

  return res.status(statusCode).json({
    ok: false,
    error,
    meta: {
      requestId: res.req?.id,
    },
  });
}
