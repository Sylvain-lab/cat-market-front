import { fetchUrl } from "../_utils/request";

function fetchUser(object) {
  // 安全拼接 URL
  const basePath = "/auth";
  const urlPath = object.url.startsWith("/") ? object.url : "/" + object.url;
  const fullUrl = basePath + urlPath; // 或使用模板字符串 `${basePath}${urlPath}`
  return fetchUrl({
    ...object,
    url: fullUrl
  });
}

export { fetchUser };
