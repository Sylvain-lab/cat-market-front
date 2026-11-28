import { fetchUser } from "./user";
import { config } from "../../config/index";
import { loginDemoAccount } from "../demo/index";

async function loginRequest(data) {
  if (config.demoMode) {
    const userInfo = loginDemoAccount(data);
    return {
      code: 200,
      message: "登录成功",
      data: userInfo,
    };
  }

  const result = await fetchUser({
    data,
    method: "POST",
    url: "/login",
  });
  return result;
}

//data
// | 参数 | 类型 | 必填 | 说明 |
// |------|------|------|------|
// | username | string | 是 | 用户名 |
// | password | string | 是 | 密码 |

//返回data
// {
//     "code": 200,
//     "message": "登录成功",
//     "data": {
//         "id": 1,
//         "username": "testuser",
//         "email": "test@emails.bjut.edu.cn",
//         "major": 1,
//         "grade": 2,
//         "gender": 1,
//         "interest_tags": "1,3,5",
//         "avatar": null,
//         "reputation": 100,
//         "follower_count": 0,
//         "is_admin": 0,
//         "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
//     }
// }

export { loginRequest };
