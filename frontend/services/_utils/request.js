import { handleError } from "../../utils/errorHandler";
import { config } from "../../config/index";

const baseUrl = "https://ershoumao.yhsun.cn/api";

function isLoginPage() {
  const pages = getCurrentPages();
  const current = pages?.[pages.length - 1];
  return current?.route === "pages/login/index";
}

/**
 * 根据业务 code 统一处理错误
 * @returns {boolean} 返回 true 表示已全局处理（仍会向下 reject），false 表示留给调用方处理
 */
function handleStatusCodeError(statusCode, message) {
  switch (statusCode) {
    case 400:
      handleError(message || "请求参数错误");
      return true;
    case 401: {
      if (isLoginPage()) {
        // 登录页交给调用方在输入框下展示
        return false;
      }
      handleError(message || "未登录或登录已过期");
      wx.removeStorageSync("token");
      wx.removeStorageSync("userInfo");
      wx.navigateTo({ url: "/pages/login/index" });
      return true;
    }
    case 403:
      handleError(message || "无权限访问");
      return true;
    case 404:
      handleError(message || "资源不存在");
      return true;
    case 500:
      handleError("服务器错误，请稍后再试");
      return true;
    default:
      handleError(message || "请求失败，请稍后重试");
      return true;
  }
}

function fetchUrl(options) {
  if (config.demoMode) {
    return Promise.reject(new Error("演示版已关闭后端请求"));
  }

  const defaultHeader = {};
  const token = wx.getStorageSync("token");
  if (token) defaultHeader["Authorization"] = token;
  const header = {
    ...defaultHeader,
    ...(options.header || {}),
  };

  return new Promise((resolve, reject) => {
    wx.request({
      url: baseUrl + options.url,
      data: options.data || {},
      header: header,
      method: options.method || "GET",
      dataType: "json",
      responseType: "text",
      success: (result) => {
        const { data } = result;
        const statusCode = data?.code;
        console.log(result.data);

        if (statusCode === 200) {
          resolve(result.data);
        } else {
          const handled = handleStatusCodeError(statusCode, data?.message);
          reject({ ...result.data, handled });
        }
      },
      fail: (error) => {
        handleError(error, "网络连接失败，请检查网络设置");
        reject(error);
      },
      complete: () => {},
    });
  });
}

export { fetchUrl };
// params options {
//  token?: string
//  url: string
//  method: sting
//  data: object
// }
