/**
 * 统一错误处理与弹窗
 * @param {any} error 错误对象或消息
 * @param {string} fallback 默认提示
 * @returns {string} 最终展示的消息
 */
function handleError(error, fallback = "操作失败，请稍后重试") {
  const message = normalizeMessage(error) || fallback;
  console.error(error);
  wx.showToast({
    title: message,
    icon: "none",
    duration: 3000,
  });
  return message;
}

/**
 * 直接展示错误消息，不做额外处理
 * @param {string} message
 * @param {number} duration
 */
function showErrorToast(message, duration = 3000) {
  wx.showToast({
    title: message,
    icon: "none",
    duration,
  });
}

function normalizeMessage(error) {
  if (!error) return "";
  if (typeof error === "string") return error;
  if (typeof error === "number") return String(error);
  if (error?.message) return error.message;
  if (error?.data?.message) return error.data.message;
  if (error?.errMsg) return error.errMsg;
  if (typeof error === "object") return error.msg || "";
  return "";
}

export { handleError, showErrorToast, normalizeMessage };
