import { fetchHome } from '../../services/home/home';
import { fetchRecommendProducts } from '../../services/products/recommend';
import Toast from 'tdesign-miniprogram/toast/index';

Page({
  data: {
    imgSrcs: [],
    tabList: [],
    goodsList: [],
    goodsListLoadStatus: 0,
    pageLoading: false,
    autoplay: true,
    duration: '500',
    interval: 5000,
    navigation: { type: 'dots' },
    swiperImageProps: { mode: 'scaleToFill' },
    page: 1,
    pageSize: 20,
    total: 0,
  },

  privateData: {
    tabIndex: 0,
  },

  onShow() {
    this.getTabBar().init();
  },

  onLoad() {
    this.init();
  },

  onReachBottom() {
    if (this.data.goodsListLoadStatus === 0) {
      this.loadGoodsList();
    }
  },

  onPullDownRefresh() {
    this.init();
  },

  init() {
    this.loadHomePage();
  },

  loadHomePage() {
    wx.stopPullDownRefresh();

    this.setData({
      pageLoading: true,
    });
    fetchHome().then(({ swiper, tabList }) => {
      this.setData({
        tabList,
        imgSrcs: swiper,
        pageLoading: false,
      });
      this.loadGoodsList(true);
    });
  },

  tabChangeHandle(e) {
    this.privateData.tabIndex = e.detail;
    this.loadGoodsList(true);
  },

  onReTry() {
    this.loadGoodsList();
  },

  async loadGoodsList(fresh = false) {
    if (fresh === true) { // 默认bind默认传入event,fresh设置为false
      wx.pageScrollTo({ scrollTop: 0 });
      this.data.page = 1;
    }

    if (this.data.goodsListLoadStatus === 1) return;

    this.setData({ goodsListLoadStatus: 1 });

    try {
      const res = await fetchRecommendProducts({
        page: this.data.page,
        pageSize: this.data.pageSize,
      });

      console.log(res)
      if (res.code === 200) {
        const { list, total } = res.data;
        const formattedList = (list || []).map(item => ({
          spuId: item.id, // 兼容详情页跳转
          thumb: item.images && item.images[0] ? item.images[0] : '', // 兼容列表展示
          title: item.title,
          price: item.price,
          show: false,
          height: 0,
        }));

        this.setData({
          goodsList: fresh === true ? formattedList : [...this.data.goodsList.concat(formattedList)],
          goodsListLoadStatus: formattedList.length === 0 && fresh === false ? 2 : 0,
        });

        this.data.total = total;
        this.setData({
          page: this.data.page+1
        })
        // this.data.page++;
        console.log(this.data.page,"22222222")

        if (this.data.goodsList.length >= total && total > 0) {
          this.setData({ goodsListLoadStatus: 2 });
        }
      } else {
        throw new Error(res.message);
      }
    } catch (err) {
      console.error('加载商品列表失败:', err);
      this.setData({ goodsListLoadStatus: 3 });
    }
  },

  goodListClickHandle(e) {
    const { index } = e.detail;
    const { spuId } = this.data.goodsList[index];
    wx.navigateTo({
      url: `/pages/goods/details/index?spuId=${spuId}`,
    });
  },

  goodListAddCartHandle() {
    Toast({
      context: this,
      selector: '#t-toast',
      message: '点击加入购物车',
    });
  },

  navToSearchPage() {
    wx.navigateTo({ url: '/pages/goods/search/index' });
  },

  navToActivityDetail({ detail }) {
    const { index: promotionID = 0 } = detail || {};
    wx.navigateTo({
      url: `/pages/promotion/promotion-detail/index?promotion_id=${promotionID}`,
    });
  },

});
