/**
 * 输入验证工具函数
 * @param {Object} params - 验证参数
 * @param {string} params.username - 用户名，3-50字符，仅字母数字下划线
 * @param {string} params.password - 密码，6-100字符
 * @param {string} params.email - 邮箱，仅支持@emails.bjut.edu.cn或@bjut.edu.cn
 * @param {number} params.major - 专业序号（可选）
 * @param {number} params.grade - 年级序号（可选）
 * @param {number} params.gender - 性别：0-未知，1-男，2-女（可选）
 * @param {array} params.interest_tags - 兴趣标签序号数组（可选）
 * @returns {Object} - 验证结果，包含isValid和errors属性
 */

/**
 * 验证单个字段
 * @param {string} field - 字段名
 * @param {any} value - 字段值
 * @returns {string} - 错误信息，为空表示验证通过
 */
function checkField(field, value) {
  switch (field) {
    case 'username':
      if (!value) return '用户名不能为空';
      if (value.length < 3 || value.length > 50) return '用户名长度必须在3-50字符之间';
      if (!/^[a-zA-Z0-9_]+$/.test(value)) return '用户名只能包含字母、数字和下划线';
      return '';
      
    case 'password':
      if (!value) return '密码不能为空';
      if (value.length < 6 || value.length > 100) return '密码长度必须在6-100字符之间';
      return '';
      
    case 'email':
      if (!value) return '邮箱不能为空';
      if (!/^[a-zA-Z0-9._%+-]+@(emails\.bjut\.edu\.cn|bjut\.edu\.cn)$/.test(value)) {
        return '邮箱格式不正确，仅支持@emails.bjut.edu.cn或@bjut.edu.cn';
      }
      return '';
      
    case 'major':
      if (value !== undefined && (typeof value !== 'number' || value < 0)) {
        return '专业序号必须是非负数字';
      }
      return '';
      
    case 'grade':
      if (value !== undefined && (typeof value !== 'number' || value < 0)) {
        return '年级序号必须是非负数字';
      }
      return '';
      
    default:
      return '';
  }
}

export { checkField };