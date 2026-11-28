import { fetchUser } from "./user";
import { config } from "../../config/index";
import { getCurrentDemoUser, getGuestUser } from "../demo/index";

async function fetchUserInfo() {
  if (config.demoMode) {
    return {
      code: 200,
      message: "获取成功",
      data: getCurrentDemoUser() || getGuestUser(),
    };
  }

  const result = await fetchUser({
    method: "GET",
    url: "/profile",
  });
  const userInfo = result.data;
  if (result.code === 200) {
    const userInfoString = JSON.stringify({
      id: userInfo.id,
      username: userInfo.username,
      email: userInfo.email,
      major: userInfo.major,
      grade: userInfo.grade,
      gender: userInfo.gender,
      interest_tags: userInfo.interest_tags,
      avatar: userInfo.avatar,
      reputation: userInfo.reputation,
      follower_count: userInfo.follower_count,
    });
    wx.batchSetStorageSync([
      { key: "userInfo", value: userInfoString },
      { key: "is_admin", value: userInfo.is_admin },
      { key: "selling_count", value: userInfo.selling_count },
      { key: "sold_count", value: userInfo.sold_count },
    ]);
  }
  return result;
}

// 返回 data
// {
//     "code": 200,
//     "message": "获取成功",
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
//         "selling_count": 5,
//         "sold_count": 3,
//         "created_at": "2024-01-01T00:00:00.000Z",
//         "is_admin": 0
//     }
// }

export { fetchUserInfo };
