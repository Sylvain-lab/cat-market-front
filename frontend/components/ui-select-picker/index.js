/**
 * 选择器组件
 * 用于从列表中选择单个选项，支持弹窗展示
 */
Component({
  properties: {
    // 控制弹窗显示/隐藏
    show: {
      type: Boolean,
      observer(show) {
        if (!show) return;
        this.updateDivisions();
      },
    },
    // 标题
    title: {
      type: String,
      value: "",
    },
    // 当前选中的值（code）
    value: {
      type: String,
      value: "",
      observer() {
        if (!this.data.show) return;
        this.updateDivisions();
      },
    },
    // 选择器选项列表
    pickerOptions: {
      type: Array,
      value: [],
      observer() {
        if (!this.data.show) return;
        this.updateDivisions();
      },
    },
    // 是否显示头部（包含取消/确定按钮）
    headerVisible: {
      type: Boolean,
      value: true,
    },
  },
  data: {
    // picker当前选中的索引
    pickerValue: [],
     scrolling: false,
  },
  methods: {
    /**
     * 更新picker的选中索引
     * 根据当前value在pickerOptions中查找对应项
     */
    updateDivisions() {
      const { pickerOptions, value } = this.data;
      const index = (pickerOptions || []).findIndex(
        (item) => item.code === value,
      );
      setTimeout(() => {
        this.setData({ pickerValue: index >= 0 ? [index] : [0] });
      }, 0);
    },
    /**
     * 根据索引获取对应的选项数据
     * @param {Array} indexes - picker选中的索引数组
     */
    getAreaByIndex(indexes) {
      const { pickerOptions } = this.data;
      return pickerOptions[indexes.toString()];
    },
    /**
     * picker切换选择时触发
     */
    onChange(e) {
      const currentValue = e.detail.value;
      const target = this.getAreaByIndex(currentValue);
      if (target === null) return;
      this.setData({ pickerValue: currentValue });
      this.triggerEvent("change", { value: target.code, title: this.properties.title, target: target });
    },
    /**
     * 点击确定按钮时触发
     */
    // 滚动开始
  onPickStart() {
    this.setData({ scrolling: true });
  },

  // 滚动结束
  onPickEnd() {
    this.setData({ scrolling: false });
  },

  // 修改 onConfirm 方法，加入滚动状态判断
  onConfirm() {
    if (this.data.scrolling) {
      return; // 直接返回，不触发 confirm 事件
    }
    const target = this.getAreaByIndex(this.data.pickerValue);
    this.triggerEvent("confirm", { 
      value: target?.code, 
      title: this.properties.title, 
      target 
    });
  },
    /**
     * 点击取消或关闭时触发
     */
    onClose() {
      this.triggerEvent("close");
    },
  },
});
