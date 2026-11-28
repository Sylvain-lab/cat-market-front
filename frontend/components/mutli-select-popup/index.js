Component({
  properties: {
    show: {
      type: Boolean,
      observer(show) {
        if (!show) return;
        this.syncSelectedFromProps();
      },
    },
    title: { type: String, value: "" },
    value: {
      type: String,
      value: "",
      observer() {
        if (!this.data.show) return;
        this.syncSelectedFromProps();
      },
    },
    values: {
      type: Array,
      value: [],
      observer() {
        if (!this.data.show) return;
        this.syncSelectedFromProps();
      },
    },
    pickerOptions: {
      type: Array,
      value: [],
      observer() {
        this.buildDisplayOptions();
      },
    },
    headerVisible: { type: Boolean, value: true },
    enableSearch: { type: Boolean, value: true },
    searchPlaceholder: { type: String, value: "搜索选项" },
    emptyText: { type: String, value: "暂无可选项" },
    maxSelect: { type: Number, value: 0 },
    minSelect: { type: Number, value: 0 },
    cancelText: { type: String, value: "取消" },
    confirmText: { type: String, value: "确定" },
  },
  data: {
    keyword: "",
    selectedCodes: [],
    displayOptions: [],
  },
  lifetimes: {
    attached() {
      this.syncSelectedFromProps();
      this.buildDisplayOptions();
    },
  },
  methods: {
    normalizeOption(item) {
      return {
        code: `${item.code ?? ""}`,
        name: `${item.name ?? ""}`,
        disabled: !!item.disabled,
        raw: item,
      };
    },
    syncSelectedFromProps() {
      const values = Array.isArray(this.properties.values) ? this.properties.values : [];
      const legacy = this.properties.value ? [this.properties.value] : [];
      const selected = (values.length ? values : legacy).map((v) => `${v}`);
      this.setData({ selectedCodes: Array.from(new Set(selected)) }, () => this.buildDisplayOptions());
    },
    buildDisplayOptions() {
      const keyword = (this.data.keyword || "").trim();
      const selectedMap = new Set(this.data.selectedCodes);
      const options = (this.properties.pickerOptions || []).map((item) => this.normalizeOption(item));
      const filtered = keyword ? options.filter((item) => item.name.includes(keyword)) : options;
      this.setData({
        displayOptions: filtered.map((item) => ({ ...item, checked: selectedMap.has(item.code) })),
      });
    },
    emitSelectionChange(type, changedOption) {
      const { selectedCodes } = this.data;
      const options = (this.properties.pickerOptions || [])
        .map((item) => this.normalizeOption(item))
        .filter((item) => selectedCodes.includes(item.code))
        .map((item) => item.raw);
      this.triggerEvent(type, {
        values: selectedCodes,
        value: selectedCodes[0] || "",
        title: this.properties.title,
        options,
        option: changedOption || null,
      });
    },
    onKeywordInput(e) {
      this.setData({ keyword: e.detail.value || "" }, () => this.buildDisplayOptions());
    },
    onToggleOption(e) {
      const code = `${e.currentTarget.dataset.code || ""}`;
      if (!code) return;
      const target = this.data.displayOptions.find((item) => item.code === code);
      if (!target || target.disabled) return;
      const selected = new Set(this.data.selectedCodes);
      if (selected.has(code)) {
        selected.delete(code);
      } else {
        const maxSelect = Number(this.properties.maxSelect || 0);
        if (maxSelect > 0 && selected.size >= maxSelect) {
          this.triggerEvent("limit", { maxSelect, code, title: this.properties.title });
          return;
        }
        selected.add(code);
      }
      this.setData({ selectedCodes: Array.from(selected) }, () => {
        this.buildDisplayOptions();
        this.emitSelectionChange("change", target.raw);
      });
    },
    onConfirm() {
      const minSelect = Number(this.properties.minSelect || 0);
      if (minSelect > 0 && this.data.selectedCodes.length < minSelect) {
        this.triggerEvent("invalid", { minSelect, title: this.properties.title });
        return;
      }
      this.emitSelectionChange("confirm");
    },
    onClose() {
      this.triggerEvent("close");
    },
  },
});
