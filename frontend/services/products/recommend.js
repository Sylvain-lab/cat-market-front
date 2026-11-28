import { config } from "../../config/index";
import { getLocalProductSummaries } from "../demo/index";
import { getGoodsList } from "../../model/goods";

/**
 * 获取推荐商品列表
 * @param {Object} params
 * @param {number} params.page - 页码，默认1
 * @param {number} params.pageSize - 每页数量，默认20
 */
async function fetchRecommendProducts(params = {}) {
  if (config.demoMode) {
    const page = Number(params.page) || 1;
    const pageSize = Number(params.pageSize) || 20;
    const baseProducts = getGoodsList(7, 20).map((item) => ({
      id: item.spuId,
      spuId: item.spuId,
      title: item.title,
      images: item.images,
      price: item.minSalePrice,
      description: item.description,
    }));
    const localProducts = getLocalProductSummaries().map((item) => ({
      id: item.spuId,
      spuId: item.spuId,
      title: item.title,
      images: item.images,
      price: item.minSalePrice,
      description: item.description,
    }));
    const allProducts = [...localProducts, ...baseProducts];
    const start = (page - 1) * pageSize;

    return {
      code: 200,
      message: "获取成功",
      data: {
        list: allProducts.slice(start, start + pageSize),
        total: allProducts.length,
        page,
        pageSize,
      },
    };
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

export { fetchRecommendProducts };
