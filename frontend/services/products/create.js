import { config } from "../../config/index";
import { createDemoProduct } from "../demo/index";

async function createProduct(data) {
  if (config.demoMode) {
    const product = createDemoProduct(data);
    return {
      code: 200,
      message: "商品发布成功",
      data: {
        productId: product.spuId,
        expireTime: new Date(
          Date.now() + Number(data.expireDays || 30) * 24 * 60 * 60 * 1000,
        ).toISOString(),
      },
    };
  }

  const { fetchUrl } = require("../_utils/request");
  const result = await fetchUrl({
    data,
    method: "POST",
    url: "/products/create",
  });
  
  return result;
}

// data
// | 参数 | 类型 | 必填 | 说明 |
// |------|------|------|------|
// | title | string | 是 | 商品标题 |
// | description | string | 否 | 商品描述 |
// | price | number | 是 | 价格 |
// | conditionLevel | number | 否 | 新旧程度(1-10)，默认5 |
// | categoryId | number | 否 | 分类ID |
// | tags | array | 否 | 标签序号数组 |
// | contactInfo | string | 是 | 联系方式 |
// | onlineService | string | 否 | 在线客服联系方式 |
// | expireDays | number | 否 | 有效期限(天)，默认30 |
// | images | array | 否 | 图片URL数组 |

// 返回 data
// {
//     "code": 200,
//     "message": "商品发布成功",
//     "data": {
//         "productId": 1,
//         "expireTime": "2024-02-01T00:00:00.000Z"
//     }
// }

export { createProduct };
