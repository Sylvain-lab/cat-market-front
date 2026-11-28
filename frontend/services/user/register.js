import { fetchUser } from "./user";
import { config } from "../../config/index";
import { registerDemoAccount } from "../demo/index";

async function registerRequest(data) {
  if (config.demoMode) {
    const userInfo = registerDemoAccount(data);
    return {
      code: 200,
      message: "注册成功",
      data: {
        userId: userInfo.id,
        username: userInfo.username,
        email: userInfo.email,
        token: userInfo.token,
      },
    };
  }

  const result = await fetchUser({
    data,
    method: "POST",
    url: "/register",
  });
  if (result.code === 200) {
    wx.setStorageSync("token", result.data.token);
  }
  return result;
}

//data
// | 参数 | 类型 | 必填 | 说明 |
// |------|------|------|------|
// | username | string | 是 | 用户名，3-50字符，仅字母数字下划线 |
// | password | string | 是 | 密码，6-100字符 |
// | email | string | 是 | 邮箱，仅支持@emails.bjut.edu.cn或@bjut.edu.cn |
// | major | number | 否 | 专业序号 |
// | grade | number | 否 | 年级序号 |
// | gender | number | 否 | 性别：0-未知，1-男，2-女 |
// | interest_tags | array | 否 | 兴趣标签序号数组 |

//返回data
// {
//     "code": 200,
//     "message": "注册成功",
//     "data": {
//         "userId": 1,
//         "username": "testuser",
//         "email": "test@emails.bjut.edu.cn",
//         "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
//     }
// }

export { registerRequest };
