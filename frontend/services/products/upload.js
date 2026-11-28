import { handleError } from "../../utils/errorHandler";
import { config } from "../../config/index";

const baseUrl = "https://ershoumao.yhsun.cn/api";

function copyImageToUserData(filePath, index) {
  try {
    const fileSystem = wx.getFileSystemManager();
    const uploadDir = `${wx.env.USER_DATA_PATH}/demo-uploads`;

    try {
      fileSystem.accessSync(uploadDir);
    } catch (error) {
      fileSystem.mkdirSync(uploadDir, true);
    }

    const extensionMatch = filePath.match(/(\.[a-zA-Z0-9]+)$/);
    const extension = extensionMatch ? extensionMatch[1] : ".jpg";
    const targetPath = `${uploadDir}/${Date.now()}-${index}${extension}`;
    fileSystem.copyFileSync(filePath, targetPath);
    return targetPath;
  } catch (error) {
    console.warn("演示图片复制失败，将使用临时路径", error);
    return filePath;
  }
}

/**
 * 上传单张商品图片
 * @param {string} filePath 本地临时路径
 * @returns {Promise<string[]>} 后端返回的图片地址数组
 */
function uploadSingleImage(filePath) {
  const token = wx.getStorageSync("token");
  const header = token ? { Authorization: token } : {};

  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url: `${baseUrl}/products/upload`,
      filePath,
      name: "images",
      header,
      success: (res) => {
        let data;

        try {
          data = JSON.parse(res.data || "{}");
        } catch (error) {
          handleError(error, "上传返回解析失败");
          return reject(error);
        }

        const isSuccess = res.statusCode === 200 && data.code === 200;

        if (isSuccess) {
          resolve(data?.data?.images || []);
        } else {
          handleError(data, data?.message || "图片上传失败");
          reject(data);
        }
      },
      fail: (error) => {
        handleError(error, "图片上传失败");
        reject(error);
      },
    });
  });
}

/**
 * 批量上传商品图片
 * @param {string[]} imagePaths
 * @returns {Promise<{code:number,message:string,data:{images:string[]}}>}
 */
async function uploadProductImages(imagePaths = []) {
  if (config.demoMode) {
    const images = imagePaths.map((filePath, index) =>
      copyImageToUserData(filePath, index),
    );
    return {
      code: 200,
      message: "上传成功",
      data: { images },
    };
  }

  const uploaded = [];

  for (const filePath of imagePaths) {
    const urls = await uploadSingleImage(filePath);
    uploaded.push(...urls);
  }

  return {
    code: 200,
    message: "上传成功",
    data: { images: uploaded },
  };
}

export { uploadProductImages };
