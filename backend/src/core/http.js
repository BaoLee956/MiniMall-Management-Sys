// Định dạng phản hồi thống nhất của API: { success, message, data }.
export const sendSuccess = (res, status, message, data = null, extra = {}) =>
  res.status(status).json({ success: true, message, data, ...extra });

export const sendError = (res, status, message, data = null) =>
  res.status(status).json({ success: false, message, data });
