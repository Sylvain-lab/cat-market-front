import { uploadProductImages } from "../../services/products/upload";
import { createProduct } from "../../services/products/create";
import { handleError } from "../../utils/errorHandler";
import { categoryMap } from "../../utils/user/typeMap/productsMap";
import { tagMap } from "../../utils/user/typeMap/tagMap";
import {compressImageWithNewCanvas} from './utils/compress'

Page({
  data: {
    title: "",
    description: "",
    price: "",
    conditionLevel: 5,
    categoryId: null,
    categoryIds: [],
    tags: [],
    contactInfo: "",
    expireDays: 30,
    images: [],
    uploadedImages: [],
    isUploading: false,
    isSubmitting: false, // 新增：提交状态锁
    categoryList: categoryMap,
    categoryIndex: -1,
    selectedCategoryText: "",
    conditionList: [
      "1 成新",
      "2 成新",
      "3 成新",
      "4 成新",
      "5 成新",
      "6 成新",
      "7 成新",
      "8 成新",
      "9 成新",
      "10 成新",
    ],
    conditionIndex: 4,
    tagList: tagMap,
    selectedTagText: "",
    expireList: ["7 天", "15 天", "30 天", "60 天", "90 天"],
    expireIndex: 2,
    expireDaysMap: [7, 15, 30, 60, 90],
    picker: { show: false, title: "", values: [], pickerOptions: [] },
    categoryPicker: {
      show: false,
      title: "商品分类",
      values: [],
      pickerOptions: [],
    },
    tagPicker: {
      show: false,
      title: "商品标签",
      values: [],
      pickerOptions: [],
    },
  },

  onShow() {
    this.getTabBar().init();
  },

  onInput(e) {
    const { field } = e.currentTarget.dataset;
    this.setData({ [field]: e.detail.value });
  },

  _getOptions(list) {
    return list.map((item) => ({
      code: String(item.code !== undefined ? item.code : item),
      name: item.name || item,
    }));
  },

  getSelectedTagText(tags) {
    return tags
      .map((code) => this.data.tagList.find((t) => t.code === code)?.name)
      .filter(Boolean)
      .join(",");
  },

  getSelectedCategoryText(ids) {
    return ids
      .map((code) => this.data.categoryList.find((c) => c.code === code)?.name)
      .filter(Boolean)
      .join(",");
  },

  onChangeMenu(e) {
    const { type } = e.currentTarget.dataset;
    const config = {
      category: {
        key: "categoryPicker",
        title: "商品分类",
        opts: this._getOptions(this.data.categoryList),
        vals: this.data.categoryIds,
      },
      tags: {
        key: "tagPicker",
        title: "商品标签",
        opts: this._getOptions(this.data.tagList),
        vals: this.data.tags,
      },
      condition: {
        key: "picker",
        title: "新旧程度",
        opts: this.data.conditionList.map((n, i) => ({
          code: String(i),
          name: n,
        })),
        val: this.data.conditionIndex,
      },
      expire: {
        key: "picker",
        title: "有效期限",
        opts: this.data.expireList.map((n, i) => ({
          code: String(i),
          name: n,
        })),
        val: this.data.expireIndex,
      },
    }[type];

    if (config) {
      this.setData({
        [`${config.key}.show`]: true,
        [`${config.key}.title`]: config.title,
        [`${config.key}.pickerOptions`]: config.opts,
        [`${config.key}.values`]: (config.vals || [config.val]).map(String),
      });
    }
  },

  onPickerClose() {
    this.setData({ "picker.show": false });
  },
  onCategoryPickerClose() {
    this.setData({ "categoryPicker.show": false });
  },
  onTagPickerClose() {
    this.setData({ "tagPicker.show": false });
  },

  onPickerConfirm(e) {
    const { value, title } = e.detail;
    const idx = parseInt(value);
    if (title === "新旧程度")
      this.setData({ conditionIndex: idx, conditionLevel: idx + 1 });
    if (title === "有效期限")
      this.setData({
        expireIndex: idx,
        expireDays: this.data.expireDaysMap[idx],
      });
    this.onPickerClose();
  },

  onCategoryPickerConfirm(e) {
    const vals = (
      Array.isArray(e.detail.values) ? e.detail.values : [e.detail.value]
    )
      .filter((v) => v !== undefined && v !== null && v !== "")
      .map(Number);

    this.setData({
      categoryIds: vals,
      categoryId: vals[0] || null,
      selectedCategoryText: this.getSelectedCategoryText(vals),
      "categoryPicker.show": false,
    });
  },

  onTagPickerConfirm(e) {
    const vals = (
      Array.isArray(e.detail.values) ? e.detail.values : [e.detail.value]
    )
      .filter((v) => v !== undefined && v !== null && v !== "")
      .map(Number);

    this.setData({
      tags: vals,
      selectedTagText: this.getSelectedTagText(vals),
      "tagPicker.show": false,
    });
  },

  handleChooseImage() {
    wx.chooseImage({
      count: 9 - this.data.images.length,
      sizeType: ["compressed"],
      success: (res) =>{
        this.setData({
          images: this.data.images.concat(res.tempFilePaths || []),
        })}
    });
  },

  async handleUploadImages() {
    if (this.data.isUploading || !this.data.images.length)
      return wx.showToast({
        title: !this.data.images.length ? "请先选择图片" : "正在上传",
        icon: "none",
      });
      const compressedUrl = await Promise.all(this.data.images.map((url) => compressImageWithNewCanvas(url)))
      console.log(compressedUrl)
    const pending = compressedUrl
      .map((path, index) => ({ path, index }))
      .filter((item) => !this.data.uploadedImages[item.index]);
    if (!pending.length)
      return wx.showToast({ title: "没有需要上传的图片", icon: "none" });

    this.setData({ isUploading: true });
    wx.showLoading({ title: "上传中...", mask: true });
    try {
      const { data } = await uploadProductImages(pending.map((i) => i.path));
      const urls = [...this.data.uploadedImages];
      (data?.images || []).forEach((url, i) => (urls[pending[i].index] = url));
      this.setData({ uploadedImages: urls });
      wx.showToast({ title: "上传成功", icon: "success" });
    } catch (e) {
      handleError(e, "上传失败");
    } finally {
      this.setData({ isUploading: false });
      wx.hideLoading();
    }
  },

  handleDeleteImage(e) {
    const { index } = e.currentTarget.dataset;
    const images = [...this.data.images];
    const uploaded = [...this.data.uploadedImages];
    images.splice(index, 1);
    if (uploaded.length > index) uploaded.splice(index, 1);
    this.setData({ images, uploadedImages: uploaded });
  },

  async handleSubmit() {
    // 防重复点击锁
    if (this.data.isSubmitting) {
      return;
    }

    const { title, categoryIds, price, contactInfo, images, uploadedImages } =
      this.data;

    // 表单验证
    if (!title.trim() || title.trim().length < 3)
      return wx.showToast({
        title: !title.trim() ? "请填写标题" : "标题至少3字",
        icon: "none",
      });
    if (!categoryIds || categoryIds.length === 0)
      return wx.showToast({ title: "请选择分类", icon: "none" });
    if (!price || parseFloat(price) <= 0)
      return wx.showToast({ title: "请填写价格", icon: "none" });
    if (!contactInfo.trim())
      return wx.showToast({ title: "请填写联系方式", icon: "none" });
    if (images.length > uploadedImages.length)
      return wx.showToast({ title: "请先上传图片", icon: "none" });

    // 设置提交锁
    this.setData({ isSubmitting: true });
    wx.showLoading({ title: "发布中...", mask: true });

    try {
      // 准备提交数据
      const submitData = {
        title: title.trim(),
        description: this.data.description || "",
        price: parseFloat(price),
        conditionLevel: this.data.conditionLevel || 5,
        categoryId: categoryIds[0] || null,
        tags: this.data.tags || [],
        contactInfo: contactInfo.trim(),
        onlineService: "", // 可选字段
        expireDays: this.data.expireDays || 30,
        images: uploadedImages.filter(Boolean) || [],
      };

      console.log("提交数据:", submitData);

      // 调用发布商品接口
      const result = await createProduct(submitData);

      wx.hideLoading();

      // 发布成功处理
      wx.showToast({
        title: "商品发布成功",
        icon: "success",
        duration: 2000,
      });

      console.log("发布结果:", result);

      // 2秒后返回上一页
      setTimeout(() => {
        wx.switchTab({ url: "/pages/home/home" });
      }, 2000);
    } catch (error) {
      wx.hideLoading();

      // 错误时释放锁
      this.setData({ isSubmitting: false });

      if (error.code === 401) {
        wx.showModal({
          title: "请先登录",
          content: "发布商品前需要先登录本地演示账号。",
          confirmText: "去登录",
          success: (res) => {
            if (res.confirm) wx.navigateTo({ url: "/pages/login/index" });
          },
        });
        return;
      }

      handleError(error, "发布失败，请重试");
      console.error("发布商品失败:", error);
    }
  },
});
