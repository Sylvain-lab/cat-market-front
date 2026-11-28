import { fetchUserInfo } from "../../services/user/fetchUserInfo";
import {
  majorList,
  gradeList,
  interestTagList,
  genderList,
} from "../../utils/user/typeMap/userCenterInfoMap";
import { changeUserInfo } from "../../services/user/changeUserInfo";

Page({
  data: {
    isLoggedIn: false,
    username: "",
    email: "",
    avatar: "",
    reputation: 0,
    follower_count: 0,
    selling_count: 0,
    sold_count: 0,
    rawMajor: "",
    major: "",
    grade: "",
    gender: 0,
    genderText: "",
    interestTags: [],
    rawInterestTags: [],
    picker: {
      show: false,
      title: "",
      value: "",
      pickerOptions: [],
    },
    interestPicker: {
      show: false,
      title: "感兴趣专区",
      pickerOptions: [],
    },
  },

  onLoad() {
    this.loadUserInfo();
  },

  onShow() {
    this.loadUserInfo();
    this.getTabBar().init();
  },
  //获取数据并渲染
  async loadUserInfo() {
    let userInfo = "";
    const result = await fetchUserInfo();

    if (result.code === 200) {
      userInfo = result.data;
    } else {
      const userInfoStr = wx.getStorageSync("userInfo");

      if (userInfoStr) userInfo = JSON.parse(userInfoStr);
    }

    const genderText = genderList[userInfo.gender] || "未知";
    console.log(userInfo, "111");
    if (userInfo) {
      const rawInterestTags = userInfo.interest_tags ? this.getInterestTagIds(userInfo.interest_tags): []
      const interestTags = rawInterestTags
        .map((id) => interestTagList[id] || "")
        .filter((tag) => tag);

      this.setData({
        isLoggedIn: Boolean(userInfo.username),
        username: userInfo.username || "",
        email: userInfo.email || "",
        avatar: userInfo.avatar || "",
        reputation: userInfo.reputation || 0,
        follower_count: userInfo.follower_count || 0,
        selling_count: userInfo.selling_count || 0,
        sold_count: userInfo.sold_count || 0,
        rawMajor: userInfo.major,
        rawGrade: userInfo.grade,
        major: userInfo.major ? majorList[userInfo.major] : "未知",
        grade: userInfo.grade ? gradeList[userInfo.grade] : "未知",
        genderText,
        gender: userInfo.gender,
        interestTags,
        rawInterestTags,
      });
    }
  },

  getInterestTagIds(rawTags) {
    return rawTags
      .split(",")
      .map((id) => parseInt(id.trim()))
      .filter((id) => !Number.isNaN(id));
  },
  getInterestTagOptions() {
    return interestTagList.map((name, index) => ({
      code: String(index),
      name,
    }));
  },
  updateUserInfo(updateData, afterClose = true) {
    changeUserInfo({ ...updateData })
      .then((result) => {
        if (result.code === 200) {
          wx.showToast({ title: "更新成功", icon: "success" });
          this.loadUserInfo();
        } else {
          wx.showToast({ title: result.message || "更新失败", icon: "none" });
        }
      })
      .catch(() => {
        wx.showToast({ title: "更新失败", icon: "none" });
      })
      .finally(() => {
        if (afterClose) this.onPickerClose();
      });
  },
  onChangeMenu(e) {
    const { type } = e.currentTarget.dataset;

    switch (type) {
      case "gender":
        this.setData({
          "picker.show": true,
          "picker.title": "性别",
          "picker.pickerOptions": genderList.map((value, index) => ({
            code: String(index),
            name: value,
          })),
          "picker.value": String(this.data.gender),
        });
        break;
      case "major":
        this.setData({
          "picker.show": true,
          "picker.title": "专业",
          "picker.pickerOptions": majorList.map((value, index) => ({
            code: String(index),
            name: value,
          })),
          "picker.value": String(this.data.rawMajor),
        });
        break;
      case "grade":
        this.setData({
          "picker.show": true,
          "picker.title": "年级",
          "picker.pickerOptions": gradeList.map((value, index) => ({
            code: String(index),
            name: value,
          })),
          "picker.value": String(this.data.rawGrade),
        });
        break;
      case "interestTags":
        this.setData({
          "interestPicker.show": true,
          "interestPicker.title": "感兴趣专区",
          "interestPicker.pickerOptions": this.getInterestTagOptions(),
        });
        break;
      default:
        break;
    }
  },
  onPickerClose() {
    this.setData({ "picker.show": false });
  },
  onInterestPickerClose() {
    this.setData({ "interestPicker.show": false });
  },
  onPickerConfirm(e) {
    const { value, title } = e.detail;

    switch (title) {
      case "性别": {
        const genderValue = parseInt(value);
        const genderText = genderList[genderValue] || "未知";
        this.setData({ gender: genderValue, genderText });
        this.updateUserInfo({ gender: genderValue });
        break;
      }
      case "专业": {
        const majorValue = parseInt(value);
        const majorText = majorList[majorValue] || `专业${majorValue}`;
        this.setData({ rawMajor: majorValue, major: majorText });
        this.updateUserInfo({ major: majorValue });
        break;
      }
      case "年级": {
        const gradeValue = parseInt(value);
        const gradeText = gradeList[gradeValue] || `年级${gradeValue}`;
        this.setData({ rawGrade: gradeValue, grade: gradeText });
        this.updateUserInfo({ grade: gradeValue });
        break;
      }
      default:
        this.onPickerClose();
        break;
    }
  },
  onInterestPickerConfirm(e) {
    console.log(e);
    const { values } = e.detail;
    const rawInterestTags = values
      .map((value) => parseInt(value))
      .sort((a, b) => a - b);

    const interestTags = rawInterestTags
      .map((id) => interestTagList[id])
      .filter(Boolean);

    this.setData({
      rawInterestTags,
      interestTags,
      "interestPicker.show": false,
    });

    this.updateUserInfo({ interest_tags: rawInterestTags }, false);
  },

  onClickMenu(e) {
    const { type } = e.currentTarget.dataset;

    switch (type) {
      case "address":
        wx.navigateTo({ url: "/pages/usercenter/address/list/index" });
        break;
      case "coupon":
        wx.showToast({ title: "优惠券功能开发中", icon: "none" });
        break;
      case "point":
        wx.showToast({ title: "积分功能开发中", icon: "none" });
        break;
      case "help-center":
        wx.navigateTo({ url: "/pages/helpcenter/index" });
        break;
      case "service":
        wx.makePhoneCall({ phoneNumber: "400-888-8888" });
        break;
      default:
        break;
    }
  },

  handleLogout() {
    if (!this.data.isLoggedIn) {
      wx.navigateTo({ url: "/pages/login/index" });
      return;
    }

    wx.showModal({
      title: "提示",
      content: "确定要退出登录吗？",
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync("token");
          wx.removeStorageSync("userInfo");
          wx.reLaunch({ url: "/pages/login/index" });
        }
      },
    });
  },
});
