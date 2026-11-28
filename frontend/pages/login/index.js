import { cryptoPassword } from "../../utils/user/cryptoPassword";
import { checkField } from "./utils/checkInput";
import { loginRequest } from "../../services/user/login";
import { normalizeMessage } from "../../utils/errorHandler";

Page({
  data: {
    username: "",
    rawPassword: "",
    password: "",
    showRegister: false,
    nameError: "",
    psdError: "",
    isLoading: false,
  },

  handleUsernameInput(e) {
    this.setData({
      username: e.detail.value,
      nameError: checkField("username", e.detail.value),
    });
  },

  handlePasswordInput(e) {
    this.setData({
      rawPassword: e.detail.value,
      psdError: checkField("password", e.detail.value),
    });
  },

  async handleLogin() {
    if (this.isLoading) return;
    const { username, rawPassword } = this.data;

    const nameError = checkField("username", username);
    const psdError = checkField("password", rawPassword);

    this.setData({
      nameError,
      psdError,
    });
    if (nameError || psdError) {
      return;
    }

    if (!username || !rawPassword) {
      this.setData({
        nameError: !username ? "请输入账号" : "",
        psdError: !rawPassword ? "请输入密码" : "",
      });
      return;
    }

    this.setData({ isLoading: true });
    const data = {
      username: username,
      password: cryptoPassword(rawPassword),
    };

    try {
      const result = await loginRequest(data);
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
          { key: "token", value: userInfo.token },
          { key: "is_admin", value: userInfo.is_admin },
        ]);
        wx.showToast({
          title: "登录成功",
          icon: "success",
        });

        setTimeout(() => {
          wx.switchTab({
            url: "../home/home",
          });
        }, 1000);
      }
    } catch (e) {
      const msg = normalizeMessage(e) || "";
      if (e.code === 401) {
        if (msg.includes("密码")) {
          this.setData({ psdError: msg });
        } else if (msg.includes("用户") || msg.includes("账号")) {
          this.setData({ nameError: msg });
        } else {
          this.setData({ psdError: msg || "登录失败" });
        }
      } else {
        this.setData({ psdError: msg || "登录失败" });
      }
    } finally {
      this.setData({ isLoading: false });
    }
  },

  switchToRegister() {
    this.setData({
      showRegister: true,
    });
  },

  switchToLogin() {
    this.setData({
      showRegister: false,
    });
  },

  handleRegisterSuccess(e) {
    const { username } = e.detail;
    setTimeout(() => {
      this.setData({
        showRegister: false,
        username: username || "",
      });
    }, 1500);
  },
});
