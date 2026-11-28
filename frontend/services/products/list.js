import { config } from "../../config/index";
import { fetchRecommendProducts } from "./recommend";

/**
 * 获取通用商品列表
 * @param {Object} params
 * @param {number} [params.page=1] - 页码
 * @param {number} [params.pageSize=20] - 每页数量
 * @param {number} [params.categoryId] - 分类ID
 * @param {number} [params.sellerId] - 卖家ID
 * @param {number} [params.minPrice] - 最低价格
 * @param {number} [params.maxPrice] - 最高价格
 * @param {number} [params.conditionLevel] - 最低新旧程度
 * @param {string} [params.sortBy] - 排序方式：price_asc, price_desc, view_count
 */
async function fetchProductsList(params = {}) {
  if (config.demoMode) {
    return fetchRecommendProducts(params);
  }

  const { fetchUrl } = require("../_utils/request");
  const result = await fetchUrl({
    data: params,
    method: "GET",
    url: "/products/list",
  });
  return result;
}

// 响应示例:
// {
//     "code": 200,
//     "message": "获取成功",
//     "data": {
//         "list": [...],
//         "total": 100,
//         "page": 1,
//         "pageSize": 20
//     }
// }

export { fetchProductsList };
