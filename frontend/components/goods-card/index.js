Component({
  options: {
    addGlobalClass: true,
  },

  properties: {
    id: {
      type: String,
      value: "",
      observer(id) {
        this.genIndependentID(id);
        if (this.properties.thresholds?.length) {
          this.createIntersectionObserverHandle();
        }
      },
    },
    data: {
      type: Object,
      observer(data) {
        // console.log(this.properties.data)
        if (!data) {
          return;
        }
        let isValidityLinePrice = true;
        if (data.originPrice && data.price && data.originPrice < data.price) {
          isValidityLinePrice = false;
        }
        this.setData({ goods: data, isValidityLinePrice });
      },
    },
    currency: {
      type: String,
      value: "¥",
    },
    rpxWidth: {
      type: String,
      value: 1
    }

    // height: {
    //   type: Number,
    //   value: 0,
    //   observer(height){
    //     this.setData({
    //       height: height
    //     })
    //   }
    // }
  },

  data: {
    independentID: "",
    goods: { id: "" },
    isValidityLinePrice: false,
    height: 0,
    triggered: false,
    loadTimer: null, // 图片加载超时定时器
  },

  lifetimes: {
    ready() {
      this.init();
      
      // 如果没有图片，直接设置默认高度 1:1
      if (this.properties.data.thumb == null) {
        const ImageHeight = this.properties.rpxWidth * 480;
        this.triggerEvent("ImageLoaded", {
          height: ImageHeight,
          id: this.data.goods.id,
        });
        this.setData({ triggered: true });
        return;
      }

      // 设置超时定时器，3秒后如果图片还没加载成功，设置默认高度 1:1
      this.data.loadTimer = setTimeout(() => {
        if (this.data.triggered) return;
        const ImageHeight = this.properties.rpxWidth * 480;
        this.setData({ triggered: true });
        this.triggerEvent("ImageLoaded", {
          height: ImageHeight,
          id: this.data.goods.id,
        });
        console.log("图片加载超时，设置默认高度 1:1", this.data.goods.title);
      }, 3000);
    },
    detached() {
      this.clear();
      // 清除超时定时器
      if (this.data.loadTimer) {
        clearTimeout(this.data.loadTimer);
        this.data.loadTimer = null;
      }
    },
  },

  pageLifeTimes: {},

  methods: {
    clickHandle() {
      this.triggerEvent("click", { goods: this.data.goods });
    },

    addCartHandle(e) {
      const { id } = e.currentTarget;
      const { id: cardID } = e.currentTarget.dataset;
      this.triggerEvent("add-cart", {
        ...e.detail,
        id,
        cardID,
        goods: this.data.goods,
      });
    },

    genIndependentID(id) {
      let independentID;
      if (id) {
        independentID = id;
      } else {
        independentID = `goods-card-${~~(Math.random() * 10 ** 8)}`;
      }
      this.setData({ independentID });
    },

    init() {
      const { thresholds, id } = this.properties;
      this.genIndependentID(id);
      if (thresholds && thresholds.length) {
        this.createIntersectionObserverHandle();
      }
    },

    clear() {
      this.clearIntersectionObserverHandle();
    },

    intersectionObserverContext: null,

    createIntersectionObserverHandle() {
      if (this.intersectionObserverContext || !this.data.independentID) {
        return;
      }
      this.intersectionObserverContext = this.createIntersectionObserver({
        thresholds: this.properties.thresholds,
      }).relativeToViewport();

      this.intersectionObserverContext.observe(
        `#${this.data.independentID}`,
        (res) => {
          this.intersectionObserverCB(res);
        },
      );
    },

    intersectionObserverCB() {
      this.triggerEvent("ob", {
        goods: this.data.goods,
        context: this.intersectionObserverContext,
      });
    },

    clearIntersectionObserverHandle() {
      if (this.intersectionObserverContext) {
        try {
          this.intersectionObserverContext.disconnect();
        } catch (e) { }
        this.intersectionObserverContext = null;
      }
    },

    onImageLoad(e) {
      if (this.data.triggered) return;
      
      // 清除超时定时器
      if (this.data.loadTimer) {
        clearTimeout(this.data.loadTimer);
        this.data.loadTimer = null;
      }
      
      const { height, width } = e.detail;
      const ImageHeight = height * (this.properties.rpxWidth * 333.15 / width);
      this.triggerEvent("ImageLoaded", {
        height: ImageHeight,
        id: this.data.goods.id,
      });
      this.setData({ triggered: true });
    },
  },
});
