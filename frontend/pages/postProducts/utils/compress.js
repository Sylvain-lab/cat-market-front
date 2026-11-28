/**
 * 使用新版 Canvas 2D API 压缩图片（不处理方向）
 * @param {string} filePath 原图临时路径
 * @param {number} maxWidth 最大宽度，默认 1280
 * @param {number} quality JPG 质量 0-1，默认 0.8
 * @returns {Promise<string>} 压缩后的临时路径
 */
export async function compressImageWithNewCanvas(filePath, maxWidth = 1280, quality = 0.8) {
  // 1. 获取 Canvas 节点
  const canvasNode = await new Promise((resolve, reject) => {
    const query = wx.createSelectorQuery();
    query.select('#compressCanvas').node().exec((res) => {
      if (res && res[0] && res[0].node) {
        resolve(res[0].node);
      } else {
        reject(new Error('未找到 Canvas 节点，请检查 id 和 type="2d"'));
      }
    });
  });
  const ctx = canvasNode.getContext('2d');

  // 2. 加载原图
  const img = canvasNode.createImage();
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = filePath;
  });

  // 3. 计算目标尺寸（等比例缩放）
  let targetWidth = img.width;
  let targetHeight = img.height;
  if (targetWidth > maxWidth) {
    targetWidth = maxWidth;
    targetHeight = Math.floor(img.height * (maxWidth / img.width));
  }

  // 4. 设置 Canvas 画布尺寸
  console.log(canvasNode)
  canvasNode.width = targetWidth;
  canvasNode.height = targetHeight;

  // 5. 清空并绘制图片
  ctx.clearRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // 6. 导出为 DataURL 并转为临时文件路径
  const dataURL = canvasNode.toDataURL('image/jpeg', quality);
  const tempFilePath = await dataURLtoTempFile(dataURL);
  return tempFilePath;
}

// 辅助函数：dataURL -> 临时文件路径
function dataURLtoTempFile(dataURL) {
  return new Promise((resolve, reject) => {
    const fs = wx.getFileSystemManager();
    const tempPath = `${wx.env.USER_DATA_PATH}/temp_${Date.now()}.jpg`;
    const base64 = dataURL.split(',')[1];
    fs.writeFile({
      filePath: tempPath,
      data: base64,
      encoding: 'base64',
      success: () => resolve(tempPath),
      fail: reject,
    });
  });
}