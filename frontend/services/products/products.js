import { createProduct } from "./create";
import { fetchProductsList } from "./list";

function fetchProducts(object) {
  if (object.url.includes("/create")) return createProduct(object.data);
  if (object.url.includes("/list")) return fetchProductsList(object.data);
  return Promise.resolve({ code: 200, message: "演示版操作成功", data: {} });
}

export { fetchProducts };
