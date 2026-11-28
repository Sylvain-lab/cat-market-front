import { fetchUser } from "./user";
import { config } from "../../config/index";
import { updateCurrentDemoUser } from "../demo/index";

async function changeUserInfo(data) {
  if (config.demoMode) {
    updateCurrentDemoUser(data);
    return {
      code: 200,
      message: "更新成功",
    };
  }

  const result = await fetchUser({
    data,
    method: "PUT",
    url: "/profile",
  });
  return result;
}

// data
// | 参数 | 类型 | 必填 | 说明 |
// |------|------|------|------|
// | major | number | 否 | 专业序号 |
// | grade | number | 否 | 年级序号 |
// | gender | number | 否 | 性别 |
// | interest_tags | array | 否 | 兴趣标签序号数组 |
// | avatar | string | 否 | 头像路径 |

// 返回 data
// {
//     "code": 200,
//     "message": "更新成功"
// }

export { changeUserInfo };
