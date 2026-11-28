import { cryptoPassword } from "../../utils/user/cryptoPassword";

const ACCOUNTS_KEY = "demo.accounts";
const PRODUCTS_KEY = "demo.products";
const DEMO_TOKEN = "demo-token";
const DEFAULT_AVATAR =
  "https://we-retail-static-1300977798.cos.ap-guangzhou.myqcloud.com/retail-ui/components-exp/avatar/avatar-1.jpg";
const DEFAULT_PRODUCT_IMAGE =
  "https://tdesign.gtimg.com/miniprogram/template/retail/goods/nz-09a.png";

function parseStorageValue(value, fallback = null) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value !== "string") return value;

  try {
    return JSON.parse(value);
  } catch (error) {
    return fallback;
  }
}

function formatInterestTags(value) {
  if (Array.isArray(value)) return value.join(",");
  return value ? String(value) : "";
}

function getLocalProducts() {
  const products = wx.getStorageSync(PRODUCTS_KEY);
  return Array.isArray(products) ? products : [];
}

function saveLocalProducts(products) {
  wx.setStorageSync(PRODUCTS_KEY, products);
}

function buildDefaultAccount() {
  return {
    id: 1,
    username: "demo",
    password: cryptoPassword("demo123"),
    email: "demo@bjut.edu.cn",
    major: 1,
    grade: 2,
    gender: 1,
    interest_tags: "1,3,5",
    avatar: DEFAULT_AVATAR,
    reputation: 100,
    follower_count: 8,
    sold_count: 3,
    is_admin: 0,
  };
}

function getDemoAccounts() {
  const storedAccounts = wx.getStorageSync(ACCOUNTS_KEY);
  if (Array.isArray(storedAccounts) && storedAccounts.length) {
    return storedAccounts;
  }

  const accounts = [buildDefaultAccount()];
  wx.setStorageSync(ACCOUNTS_KEY, accounts);
  return accounts;
}

function saveDemoAccounts(accounts) {
  wx.setStorageSync(ACCOUNTS_KEY, accounts);
}

function toPublicUser(account) {
  const localProducts = getLocalProducts();
  const sellingCount = localProducts.filter(
    (product) => String(product.sellerId) === String(account.id)
  ).length;

  return {
    id: account.id,
    username: account.username,
    email: account.email || "",
    major: account.major,
    grade: account.grade,
    gender: account.gender || 0,
    interest_tags: formatInterestTags(account.interest_tags),
    avatar: account.avatar || DEFAULT_AVATAR,
    reputation: account.reputation || 0,
    follower_count: account.follower_count || 0,
    selling_count: sellingCount,
    sold_count: account.sold_count || 0,
    is_admin: account.is_admin || 0,
    token: DEMO_TOKEN,
  };
}

function saveDemoSession(user) {
  wx.setStorageSync("token", DEMO_TOKEN);
  wx.setStorageSync("userInfo", JSON.stringify(user));
  wx.setStorageSync("is_admin", user.is_admin || 0);
}

function getGuestUser() {
  return {
    id: 0,
    username: "",
    email: "",
    major: null,
    grade: null,
    gender: 0,
    interest_tags: "",
    avatar: "",
    reputation: 0,
    follower_count: 0,
    selling_count: 0,
    sold_count: 0,
    is_admin: 0,
  };
}

function getCurrentDemoUser() {
  const token = wx.getStorageSync("token");
  const storedUser = parseStorageValue(wx.getStorageSync("userInfo"));
  if (token !== DEMO_TOKEN || !storedUser?.username) return null;

  const account = getDemoAccounts().find(
    (item) => item.username === storedUser.username
  );
  return account ? toPublicUser(account) : { ...getGuestUser(), ...storedUser };
}

function registerDemoAccount(data) {
  const accounts = getDemoAccounts();
  const username = String(data.username || "").trim();
  const accountIndex = accounts.findIndex((item) => item.username === username);
  const previousAccount =
    accountIndex >= 0 ? accounts[accountIndex] : { id: Date.now() };
  const account = {
    ...previousAccount,
    username,
    password: data.password || previousAccount.password,
    email: data.email || previousAccount.email || "",
    major:
      data.major === undefined ? previousAccount.major : Number(data.major),
    grade:
      data.grade === undefined ? previousAccount.grade : Number(data.grade),
    gender:
      data.gender === undefined ? previousAccount.gender : Number(data.gender),
    interest_tags:
      data.interest_tags === undefined
        ? previousAccount.interest_tags
        : formatInterestTags(data.interest_tags),
    avatar: previousAccount.avatar || DEFAULT_AVATAR,
    reputation: previousAccount.reputation || 50,
    follower_count: previousAccount.follower_count || 0,
    sold_count: previousAccount.sold_count || 0,
    is_admin: 0,
  };

  if (accountIndex >= 0) {
    accounts.splice(accountIndex, 1, account);
  } else {
    accounts.push(account);
  }
  saveDemoAccounts(accounts);

  const user = toPublicUser(account);
  saveDemoSession(user);
  return user;
}

function loginDemoAccount(data) {
  const account = getDemoAccounts().find(
    (item) => item.username === data.username && item.password === data.password
  );
  if (!account) {
    const error = new Error("账号或密码错误");
    error.code = 401;
    throw error;
  }

  const user = toPublicUser(account);
  saveDemoSession(user);
  return user;
}

function updateCurrentDemoUser(data) {
  const currentUser = getCurrentDemoUser();
  if (!currentUser) {
    const error = new Error("请先登录");
    error.code = 401;
    throw error;
  }

  const accounts = getDemoAccounts();
  const accountIndex = accounts.findIndex((item) => item.id === currentUser.id);
  if (accountIndex < 0) {
    throw new Error("未找到本地演示账号");
  }

  const nextAccount = {
    ...accounts[accountIndex],
    ...data,
    interest_tags:
      data.interest_tags === undefined
        ? accounts[accountIndex].interest_tags
        : formatInterestTags(data.interest_tags),
  };
  accounts.splice(accountIndex, 1, nextAccount);
  saveDemoAccounts(accounts);

  const user = toPublicUser(nextAccount);
  saveDemoSession(user);
  return user;
}

function createDemoProduct(data) {
  const currentUser = getCurrentDemoUser();
  if (!currentUser) {
    const error = new Error("请先登录后再发布商品");
    error.code = 401;
    throw error;
  }

  const now = Date.now();
  const images = (data.images || []).filter(Boolean);
  const priceInCents = Math.round(Number(data.price || 0) * 100);
  const productId = `demo-${now}`;
  const primaryImage = images[0] || DEFAULT_PRODUCT_IMAGE;
  const product = {
    ...data,
    spuId: productId,
    sellerId: currentUser.id,
    sellerName: currentUser.username,
    primaryImage,
    images: images.length ? images : [primaryImage],
    available: 1,
    minSalePrice: priceInCents,
    minLinePrice: priceInCents,
    maxSalePrice: priceInCents,
    maxLinePrice: priceInCents,
    spuStockQuantity: 1,
    soldNum: 0,
    isPutOnSale: 1,
    categoryIds: data.categoryId ? [String(data.categoryId)] : [],
    spuTagList: (data.tags || []).map((tag) => ({ title: String(tag) })),
    specList: [
      {
        specId: "demo-condition",
        title: "成色",
        specValueList: [
          {
            specValueId: "demo-condition-value",
            specId: "demo-condition",
            specValue: `${data.conditionLevel || 5}成新`,
          },
        ],
      },
    ],
    skuList: [
      {
        skuId: `demo-sku-${now}`,
        skuImage: primaryImage,
        price: priceInCents,
        specInfo: [
          {
            specId: "demo-condition",
            specValueId: "demo-condition-value",
          },
        ],
        stockInfo: { stockQuantity: 1 },
      },
    ],
    uploadedImages: images,
    createdAt: new Date(now).toISOString(),
  };

  const products = getLocalProducts();
  products.unshift(product);
  saveLocalProducts(products);

  const account = getDemoAccounts().find(
    (item) => item.id === currentUser.id
  );
  if (account) saveDemoSession(toPublicUser(account));
  return product;
}

function getLocalProductSummaries() {
  return getLocalProducts().map((product) => ({
    ...product,
    thumb: product.primaryImage,
  }));
}

function findLocalProduct(productId) {
  return (
    getLocalProducts().find(
      (product) => String(product.spuId) === String(productId)
    ) || null
  );
}

function initializeDemoData() {
  getDemoAccounts();
  if (!Array.isArray(wx.getStorageSync(PRODUCTS_KEY))) {
    saveLocalProducts([]);
  }
}

export {
  createDemoProduct,
  findLocalProduct,
  getCurrentDemoUser,
  getDemoAccounts,
  getGuestUser,
  getLocalProductSummaries,
  getLocalProducts,
  initializeDemoData,
  loginDemoAccount,
  registerDemoAccount,
  saveDemoSession,
  updateCurrentDemoUser,
};
