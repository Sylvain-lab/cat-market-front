import { registerRequest } from "../../../../services/user/register";
import {
  majorList,
  gradeList,
  interestTagList,
  genderList,
} from "../../../../utils/user/typeMap/userCenterInfoMap";
import { checkField } from "../../utils/checkInput";
import { cryptoPassword } from "../../../../utils/user/cryptoPassword";

Component({
  properties: {},

  data: {
    // 注册表单数据
    regUsername: "",
    regPassword: "",
    regConfirmPassword: "",
    regEmail: "",
    regGender: 0,
    regGenderText: "未知",
    regMajor: 0,
    regMajorText: "",
    regGrade: 0,
    regGradeText: "",
    regInterestTags: [],
    regRawInterestTags: [],

    // 注册错误信息
    regUsernameError: "",
    regPasswordError: "",
    regConfirmPasswordError: "",
    regEmailError: "",

    isLoading: false,
    // 选择器数据
    picker: {
      show: false,
      title: "",
      value: "",
      pickerOptions: [],
    },
    interestPicker: {
      show: false,
      title: "选择感兴趣专区",
      values: [],
      pickerOptions: [],
    },
  },

  lifetimes: {
    attached() {
      // 初始化兴趣标签选择器选项
      const interestPickerOptions = interestTagList.map((value, index) => {
        return { code: String(index), name: value };
      });

      this.setData({
        "interestPicker.pickerOptions": interestPickerOptions,
      });
    },
  },

  methods: {
    // 注册表单输入处理
    handleRegUsernameInput(e) {
      this.setData({
        regUsername: e.detail.value,
        regUsernameError: checkField("username", e.detail.value),
      });
    },

    handleRegPasswordInput(e) {
      const password = e.detail.value;
      let regPasswordError = checkField("password", password);

      // 检查确认密码是否匹配
      if (
        this.data.regConfirmPassword &&
        password !== this.data.regConfirmPassword
      ) {
        regPasswordError = regPasswordError || "密码与确认密码不一致";
      }

      this.setData({
        regPassword: password,
        regPasswordError: regPasswordError,
      });
    },

    handleRegConfirmPasswordInput(e) {
      const confirmPassword = e.detail.value;
      let regConfirmPasswordError = "";

      if (!confirmPassword) {
        regConfirmPasswordError = "请确认密码";
      } else if (confirmPassword !== this.data.regPassword) {
        regConfirmPasswordError = "两次输入的密码不一致";
      }

      this.setData({
        regConfirmPassword: confirmPassword,
        regConfirmPasswordError: regConfirmPasswordError,
      });
    },

    handleRegEmailInput(e) {
      this.setData({
        regEmail: e.detail.value,
        regEmailError: checkField("email", e.detail.value),
      });
    },

    // 选择器处理
    onChangeMenu(e) {
      const { type } = e.currentTarget.dataset;

      switch (type) {
        case "gender":
          const genderPickerOptions = genderList.map((value, index) => {
            return { code: String(index), name: value };
          });
          this.setData({
            "picker.show": true,
            "picker.title": "性别",
            "picker.pickerOptions": genderPickerOptions,
            "picker.value": String(this.data.regGender),
          });
          break;

        case "major":
          const majorPickerOptions = majorList.map((value, index) => {
            return { code: String(index), name: value };
          });
          this.setData({
            "picker.show": true,
            "picker.title": "专业",
            "picker.pickerOptions": majorPickerOptions,
            "picker.value": String(this.data.regMajor),
          });
          break;

        case "grade":
          const gradePickerOptions = gradeList.map((value, index) => {
            return { code: String(index), name: value };
          });
          this.setData({
            "picker.show": true,
            "picker.title": "年级",
            "picker.pickerOptions": gradePickerOptions,
            "picker.value": String(this.data.regGrade),
          });
          break;

        case "interestTags":
          this.setData({
            "picker.show": true,
            "interestPicker.show": true,
            "interestPicker.values": this.data.regRawInterestTags,
          });
          break;
      }
    },

    onPickerClose() {
      this.setData({ "picker.show": false });
    },

    onPickerConfirm(e) {
      const { value, title } = e.detail;

      switch (title) {
        case "性别":
          const genderValue = parseInt(value);
          const genderText = genderList[genderValue] || "未知";
          this.setData({
            regGender: genderValue,
            regGenderText: genderText,
          });
          break;

        case "专业":
          const majorValue = parseInt(value);
          const majorText = majorList[majorValue] || `专业${majorValue}`;
          this.setData({
            regMajor: majorValue,
            regMajorText: majorText,
          });
          break;

        case "年级":
          const gradeValue = parseInt(value);
          const gradeText = gradeList[gradeValue] || `年级${gradeValue}`;
          this.setData({
            regGrade: gradeValue,
            regGradeText: gradeText,
          });
          break;
      }
      this.onPickerClose();
    },

    onInterestPickerClose() {
      this.setData({ "interestPicker.show": false });
    },

    onInterestPickerConfirm(e) {
      const { values } = e.detail;
      const interestTags = values
        .map((id) => interestTagList[id] || "")
        .filter((tag) => tag);

      this.setData({
        regInterestTags: interestTags,
        regRawInterestTags: values,
      });
      this.onInterestPickerClose();
    },

    // 注册提交
    async handleRegister() {
      if (this.isLoading) return;
      const {
        regUsername,
        regPassword,
        regConfirmPassword,
        regEmail,
        regGender,
        regMajor,
        regGrade,
        regRawInterestTags,
      } = this.data;

      // 验证必填字段
      const regUsernameError = checkField("username", regUsername);
      const regPasswordError = checkField("password", regPassword);
      const regEmailError = checkField("email", regEmail);

      let regConfirmPasswordError = "";
      if (!regConfirmPassword) {
        regConfirmPasswordError = "请确认密码";
      } else if (regConfirmPassword !== regPassword) {
        regConfirmPasswordError = "两次输入的密码不一致";
      }

      this.setData({
        regUsernameError,
        regPasswordError,
        regConfirmPasswordError,
        regEmailError,
      });

      if (
        regUsernameError ||
        regPasswordError ||
        regConfirmPasswordError ||
        regEmailError
      ) {
        wx.showToast({
          title: "请完善注册信息",
          icon: "none",
        });
        return;
      }

      this.setData({ isLoading: true });
      // 准备注册数据
      const registerData = {
        username: regUsername,
        password: cryptoPassword(regPassword),
        email: regEmail,
      };

      // 添加可选字段（只有选择了才添加）
      if (regGender !== 0) {
        registerData.gender = regGender;
      }
      if (regMajor !== 0) {
        registerData.major = regMajor;
      }
      if (regGrade !== 0) {
        registerData.grade = regGrade;
      }
      if (regRawInterestTags.length > 0) {
        registerData.interest_tags = regRawInterestTags;
      }

      try {
        const result = await registerRequest(registerData);

        if (result.code === 200) {
          wx.showToast({
            title: "注册成功",
            icon: "success",
          });

          wx.switchTab({
            url: "../home/home",
          });
        }
      } catch (error) {
        console.error("注册失败:", error);
        wx.showToast({
          title: error.message || "注册失败",
          icon: "none",
        });
      } finally {
        this.setData({ isLoading: false });
      }
    },

    // 切换到登录
    switchToLogin() {
      this.triggerEvent("navigatetologin");
    },
  },
});
