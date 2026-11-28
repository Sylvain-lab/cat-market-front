Component({
  externalClasses: ["wr-class"],

  properties: {
    goodsList: {
      type: Array,
      value: [],
      observer(newVal) {
        if(newVal.length && newVal.length == this.data.goodsListLength)return;
        this.data.isLoading = false;
        if (newVal && newVal.length > 0) {
          this.setSingleImage();
          this.data.goodsListLength = newVal.length
           // 数据变化时重新渲染（懒加载）
        } else if (newVal.length === 0) {
          // 清空重置
          this.setData({
            leftGoodslist: [],
            rightGoodslist: [],
            leftVisibleGoodsList: [],
            rightVisibleGoodsList: [],
            index: 0,
            lowerTop: 0,
            isScroll: false,
            isLoadingImage: false,
            goodsListLength: newVal.length
          });
        }
      },
    },
    id: {
      type: String,
      value: "",
      observer(id) {
        this.genIndependentID(id);
      },
    },
  },

  data: {
    independentID: "",
    leftGoodslist: [],
    rightGoodslist: [],
    leftVisibleGoodsList: [],
    rightVisibleGoodsList: [],
    index: 0, // 已处理到 goodsList 的第几个
    lowerTop: 0,
    lastScroll: 0,
    windowHeight: 300,
    rpxWidth: 0.5,
    imageWidth: 300,
    isScroll: false,
    isLoadingImage: false,
    leftLast: 0,
    rightLast: 0,
    isLoading: true,
    goodsListLength: [],
  },

  adjusting: false,

  lifetimes: {
    ready() {
      const { windowHeight, windowWidth } = wx.getWindowInfo();
      this.LoadedImageSet= new Set()
      this.data.windowHeight = windowHeight;
      this.data.rpxWidth = windowWidth / 750;
      this.setData({
        imageWidth: this.data.rpxWidth * (750 * 0.95 - 40) * 0.5,
        rpxWidth: this.data.rpxWidth,
      });
      this.init();
    },
  },

  methods: {
    async onImageLoaded(e) {
      //链式调用，解锁，追加
      const column = e.currentTarget.dataset.column;
      const {height, id} = e.detail;
      if(this.LoadedImageSet.has(id))return//防止重复触发事件
      this.LoadedImageSet.add(id)
      const cardHeight = height + this.data.rpxWidth * 237;
      if (column === "left") {
        await this.setData({ leftLast: this.data.leftLast + cardHeight });
      } else if (column === "right") {
        await this.setData({ rightLast: this.data.rightLast + cardHeight });
      }
      this.data.isLoadingImage = false;
      this.setSingleImage();
    },

    async setSingleImage() {
      //核心逻辑，追加单张图片
      const {
        index,
        isLoadingImage,
        leftLast,
        rightLast,
        lowerTop,
        windowHeight,
        isLoading,
        lastScroll,
      } = this.data;
      const currentBottom = lowerTop + 2 * windowHeight;
      if (
        this.data.index >= this.properties.goodsList.length - 3 &&
        !isLoading
      ) {
        this.triggerEvent("toEnd");
        this.data.isLoading = true;
      }
      const { goodsList } = this.properties;
      const aimHeight = lowerTop + 2 * windowHeight;
      if (isLoadingImage || goodsList[index] === undefined) {
        return;
      }
      if (leftLast > aimHeight && rightLast > aimHeight) {//缓冲区已满
        this.updataImageList(
          lastScroll,
          lastScroll + windowHeight
        );
        return;
      }
      this.data.isLoadingImage = true;
      this.data.index++;
      await this.appendImage(goodsList[index]);
      this.updataImageList(
          lastScroll,
          lastScroll + windowHeight
        );
    },

    // 追加单个商品到较短的一列
    appendImage(item) {
      return new Promise((resolve) => {
        if(item)item.id = this.data.index//独特标识
        const { leftLast, rightLast } = this.data;
        if (leftLast <= rightLast) {
          // 左侧追加
          if (item) item.height = leftLast;
          this.setData(
            {
              leftGoodslist: [...this.data.leftGoodslist, item],
            },
            () => {
              resolve();
            },
          );
        } else {
          if (item) item.height = rightLast;
          // 右侧追加
          this.setData(
            {
              rightGoodslist: [...this.data.rightGoodslist, item],
            },
            () => {
              resolve();
            },
          );
        }
      });
    },

    async updataImageList(startHeight, endHeight) {
      if(this.adjusting)return;
      const bufferHeight = this.data.windowHeight /2
      //虚拟列表
      startHeight = startHeight - bufferHeight > 0 ? startHeight - bufferHeight : 0;
      endHeight = endHeight + bufferHeight;
      const leftVisibleGoodsList = this.data.leftGoodslist.filter((item) => {
        return item.height >= startHeight && item.height <= endHeight;
      });
      const rightVisibleGoodsList = this.data.rightGoodslist.filter((item) => {
        return item.height >= startHeight && item.height <= endHeight;
      });
      this.setData({
        leftVisibleGoodsList,
        rightVisibleGoodsList,
      },() =>this.adjusting = false);
    },

    onClickGoods(e) {
      const { index } = e.currentTarget.dataset;
      this.triggerEvent("click", { ...e.detail, index });
    },

    onAddCart(e) {
      const { index } = e.currentTarget.dataset;
      this.triggerEvent("addcart", { ...e.detail, index });
    },

    init() {
      this.genIndependentID(this.properties.id || "");
    },

    genIndependentID(id) {
      this.setData({
        independentID: id || `goods-list-${~~(Math.random() * 10 ** 8)}`,
      });
    },

    // 滚动处理（优化后逻辑更清晰）
    async onScroll(e) {
      const { scrollTop } = e.detail;
      const currentBottom = scrollTop + this.data.windowHeight;

      if (
        Math.abs(this.data.lastScroll - scrollTop) <= 80 ||
        this.data.isScroll
      ) {
        return; //防止微小滚动
      }
      this.data.isScroll = true;
      setTimeout(() => {
        this.data.isScroll = false//节流
      }, 50);
      

      // 更新已滚动最大值（用于缓冲计算）
      this.data.lastScroll = scrollTop;
      this.data.lowerTop = Math.max(this.data.lowerTop, scrollTop);

      await this.setSingleImage(); //尝试更新图片渲染
      await this.updataImageList(scrollTop, currentBottom);

    },
  },
});
