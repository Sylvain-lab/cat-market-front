# 二手猫商城系统 API 接口文档

## 基础信息

- **基础URL**: `https://ershoumao.yhsun.cn/api`
- **认证方式**: Bearer Token (JWT)
- **请求格式**: JSON
- **响应格式**: JSON

## 通用响应格式

```json
{
    "code": 200,
    "message": "操作成功",
    "data": {}
}
```

### 状态码说明

| 状态码 | 说明 |
|--------|------|
| 200 | 成功 |
| 400 | 请求参数错误 |
| 401 | 未登录或Token无效 |
| 403 | 无权限 |
| 404 | 资源不存在 |
| 500 | 服务器内部错误 |

---

## 一、认证模块 `/api/auth`

### 1.1 用户注册

**POST** `/api/auth/register`

**请求参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| username | string | 是 | 用户名，3-50字符，仅字母数字下划线 |
| password | string | 是 | 密码，6-100字符 |
| email | string | 是 | 邮箱，仅支持@emails.bjut.edu.cn或@bjut.edu.cn |
| major | number | 否 | 专业序号 |
| grade | number | 否 | 年级序号 |
| gender | number | 否 | 性别：0-未知，1-男，2-女 |
| interest_tags | array | 否 | 兴趣标签序号数组 |

**响应示例**:

```json
{
    "code": 200,
    "message": "注册成功",
    "data": {
        "userId": 1,
        "username": "testuser",
        "email": "test@emails.bjut.edu.cn",
        "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
}
```

### 1.2 用户登录

**POST** `/api/auth/login`

**请求参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| username | string | 是 | 用户名 |
| password | string | 是 | 密码 |

**响应示例**:

```json
{
    "code": 200,
    "message": "登录成功",
    "data": {
        "id": 1,
        "username": "testuser",
        "email": "test@emails.bjut.edu.cn",
        "major": 1,
        "grade": 2,
        "gender": 1,
        "interest_tags": "1,3,5",
        "avatar": null,
        "reputation": 100,
        "follower_count": 0,
        "is_admin": 0,
        "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
}
```

### 1.3 获取个人信息

**GET** `/api/auth/profile`

**请求头**:
```
Authorization: Bearer <token>
```

**响应示例**:

```json
{
    "code": 200,
    "message": "获取成功",
    "data": {
        "id": 1,
        "username": "testuser",
        "email": "test@emails.bjut.edu.cn",
        "major": 1,
        "grade": 2,
        "gender": 1,
        "interest_tags": "1,3,5",
        "avatar": null,
        "reputation": 100,
        "follower_count": 0,
        "selling_count": 5,
        "sold_count": 3,
        "created_at": "2024-01-01T00:00:00.000Z",
        "is_admin": 0
    }
}
```

### 1.4 更新个人信息

**PUT** `/api/auth/profile`

**请求头**:
```
Authorization: Bearer <token>
```

**请求参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| major | number | 否 | 专业序号 |
| grade | number | 否 | 年级序号 |
| gender | number | 否 | 性别 |
| interest_tags | array | 否 | 兴趣标签序号数组 |
| avatar | string | 否 | 头像路径 |

**响应示例**:

```json
{
    "code": 200,
    "message": "更新成功"
}
```

### 1.5 关注/取消关注用户

**POST** `/api/auth/follow/:id`

**请求头**:
```
Authorization: Bearer <token>
```

**路径参数**:
- `id`: 被关注用户ID

**响应示例**:

```json
{
    "code": 200,
    "message": "关注成功",
    "data": {
        "followed": true
    }
}
```

### 1.6 获取粉丝列表

**GET** `/api/auth/followers`

**请求头**:
```
Authorization: Bearer <token>
```

**查询参数**:
- `page`: 页码，默认1
- `pageSize`: 每页数量，默认20

### 1.7 获取关注列表

**GET** `/api/auth/following`

**请求头**:
```
Authorization: Bearer <token>
```

**查询参数**:
- `page`: 页码，默认1
- `pageSize`: 每页数量，默认20

### 1.8 检查关注状态

**GET** `/api/auth/check-follow/:id`

**请求头**:
```
Authorization: Bearer <token>
```

**路径参数**:
- `id`: 目标用户ID

**响应示例**:

```json
{
    "code": 200,
    "data": {
        "is_following": true
    }
}
```

---

## 二、商品模块 `/api/products`

### 2.1 发布商品

**POST** `/api/products/create`

**请求头**:
```
Authorization: Bearer <token>
```

**请求参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| title | string | 是 | 商品标题 |
| description | string | 否 | 商品描述 |
| price | number | 是 | 价格 |
| conditionLevel | number | 否 | 新旧程度(1-10)，默认5 |
| categoryId | number | 否 | 分类ID |
| tags | array | 否 | 标签序号数组 |
| contactInfo | string | 是 | 联系方式 |
| onlineService | string | 否 | 在线客服联系方式 |
| expireDays | number | 否 | 有效期限(天)，默认30 |
| images | array | 否 | 图片URL数组 |

**响应示例**:

```json
{
    "code": 200,
    "message": "商品发布成功",
    "data": {
        "productId": 1,
        "expireTime": "2024-02-01T00:00:00.000Z"
    }
}
```

### 2.2 上传商品图片

**POST** `/api/products/upload`

**请求头**:
```
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

**请求参数**:
- `images`: 图片文件，最多9张

**响应示例**:

```json
{
    "code": 200,
    "message": "上传成功",
    "data": {
        "images": [
            "/uploads/products/product_1234567890_abc123.jpg"
        ]
    }
}
```

### 2.3 获取商品详情

**GET** `/api/products/detail/:id`

**路径参数**:
- `id`: 商品ID

**请求头** (可选):
```
Authorization: Bearer <token>
```

**响应示例**:

```json
{
    "code": 200,
    "message": "获取成功",
    "data": {
        "id": 1,
        "seller_id": 2,
        "title": "可爱的英短蓝猫",
        "description": "性格温顺，已打疫苗",
        "price": 2000.00,
        "condition_level": 8,
        "category_id": 1,
        "tags": [1, 2, 3],
        "contact_info": "微信: xxx",
        "online_service": "QQ: 123456",
        "publish_time": "2024-01-01T00:00:00.000Z",
        "expire_time": "2024-02-01T00:00:00.000Z",
        "view_count": 100,
        "favorite_count": 20,
        "status": 1,
        "images": ["url1", "url2"],
        "seller_name": "seller1",
        "seller_avatar": null,
        "seller_reputation": 150,
        "category_name": "英短",
        "is_favorited": false
    }
}
```

### 2.4 更新商品信息

**PUT** `/api/products/update/:id`

**请求头**:
```
Authorization: Bearer <token>
```

**路径参数**:
- `id`: 商品ID

**请求参数**: 同发布商品

### 2.5 更新商品状态

**PUT** `/api/products/status/:id`

**请求头**:
```
Authorization: Bearer <token>
```

**路径参数**:
- `id`: 商品ID

**请求参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| status | number | 是 | 状态：1-在售，2-已售，3-下架 |

### 2.6 删除商品

**DELETE** `/api/products/:id`

**请求头**:
```
Authorization: Bearer <token>
```

**路径参数**:
- `id`: 商品ID

### 2.7 获取商品列表

**GET** `/api/products/list`

**查询参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| page | number | 否 | 页码，默认1 |
| pageSize | number | 否 | 每页数量，默认20 |
| categoryId | number | 否 | 分类ID |
| sellerId | number | 否 | 卖家ID |
| minPrice | number | 否 | 最低价格 |
| maxPrice | number | 否 | 最高价格 |
| conditionLevel | number | 否 | 最低新旧程度 |
| sortBy | string | 否 | 排序：price_asc, price_desc, view_count |

**响应示例**:

```json
{
    "code": 200,
    "message": "获取成功",
    "data": {
        "list": [...],
        "total": 100,
        "page": 1,
        "pageSize": 20
    }
}
```

### 2.8 获取推荐商品列表

**GET** `/api/products/recommend`

**请求头**:
```
Authorization: Bearer <token>
```

**查询参数**:
- `page`: 页码，默认1
- `pageSize`: 每页数量，默认20

**响应示例**:

```json
{
  "code": 200,
  "message": "获取成功",
  "data": {
    "list": [
      {
        "id": 12,
        "title": "英短蓝猫幼崽",
        "price": 1800.0,
        "condition_level": 8,
        "category_id": 1,
        "view_count": 230,
        "favorite_count": 35,
        "images": ["/uploads/products/xxx.jpg"],
        "publish_time": "2024-01-02T11:22:33.000Z",
        "seller_name": "seller01",
        "seller_avatar": null,
        "seller_reputation": 150,
        "category_name": "英短",
        "weight": 123
      }
    ],
    "total": 57,
    "page": 1,
    "pageSize": 20
  }
}
```

**字段说明**:

| 字段 | 类型 | 说明 |
|------|------|------|
| id | number | 商品ID |
| title | string | 商品标题 |
| price | number | 价格 |
| condition_level | number | 新旧程度(1-10) |
| category_id | number | 分类ID |
| view_count | number | 浏览量 |
| favorite_count | number | 收藏量 |
| images | array | 图片URL数组 |
| publish_time | string | 发布时间（ISO时间） |
| seller_name | string | 卖家用户名 |
| seller_avatar | string | 卖家头像 |
| seller_reputation | number | 卖家信誉度 |
| category_name | string | 分类名称 |
| weight | number | 当前用户的推荐权重（用于排序，越大越靠前） |
| total | number | 推荐候选总数 |
| page | number | 当前页码 |
| pageSize | number | 每页条数 |

**分页规则**:
- 推荐结果按综合得分排序后分页返回；`page` 从 1 开始
- 如果 `page * pageSize` 超过 `total`，返回空列表

**错误码**:
- `401` 未登录或Token无效
- `500` 服务器内部错误

### 2.9 收藏/取消收藏商品

**POST** `/api/products/favorite/:id`

**请求头**:
```
Authorization: Bearer <token>
```

**路径参数**:
- `id`: 商品ID

**响应示例**:

```json
{
    "code": 200,
    "message": "收藏成功",
    "data": {
        "favorited": true
    }
}
```

### 2.10 获取收藏列表

**GET** `/api/products/favorites`

**请求头**:
```
Authorization: Bearer <token>
```

**查询参数**:
- `page`: 页码，默认1
- `pageSize`: 每页数量，默认20

### 2.11 获取我的商品

**GET** `/api/products/my`

**请求头**:
```
Authorization: Bearer <token>
```

**查询参数**:
- `page`: 页码，默认1
- `pageSize`: 每页数量，默认20
- `status`: 商品状态筛选

### 2.12 获取商品分类列表

**GET** `/api/products/categories`

**响应示例**:

```json
{
    "code": 200,
    "data": [
        { "id": 1, "name": "英短", "description": "英国短毛猫", "sort_order": 1 },
        { "id": 2, "name": "美短", "description": "美国短毛猫", "sort_order": 2 }
    ]
}
```

### 2.13 获取商品标签列表

**GET** `/api/products/tags`

---

## 三、交易模块 `/api/transactions`

### 3.1 创建交易

**POST** `/api/transactions/create`

**请求头**:
```
Authorization: Bearer <token>
```

**请求参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| productId | number | 是 | 商品ID |

**响应示例**:

```json
{
    "code": 200,
    "message": "交易创建成功",
    "data": {
        "transactionId": 1,
        "transactionNo": "TXN1704067200000ABC123",
        "price": 2000.00
    }
}
```

### 3.2 完成交易

**POST** `/api/transactions/complete/:id`

**请求头**:
```
Authorization: Bearer <token>
```

**路径参数**:
- `id`: 交易ID

### 3.3 取消交易

**POST** `/api/transactions/cancel/:id`

**请求头**:
```
Authorization: Bearer <token>
```

**路径参数**:
- `id`: 交易ID

**请求参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| reason | string | 否 | 取消原因 |

### 3.4 获取交易详情

**GET** `/api/transactions/detail/:id`

**请求头**:
```
Authorization: Bearer <token>
```

**路径参数**:
- `id`: 交易ID

### 3.5 根据交易编号获取详情

**GET** `/api/transactions/by-no/:transactionNo`

**请求头**:
```
Authorization: Bearer <token>
```

**路径参数**:
- `transactionNo`: 交易编号

### 3.6 获取我的交易列表

**GET** `/api/transactions/my`

**请求头**:
```
Authorization: Bearer <token>
```

**查询参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| page | number | 否 | 页码，默认1 |
| pageSize | number | 否 | 每页数量，默认20 |
| role | string | 否 | 角色：buyer, seller, all(默认) |
| status | number | 否 | 状态：0-进行中，1-已完成，2-已取消 |

---

## 四、搜索模块 `/api/search`

### 4.1 搜索商品

**GET** `/api/search/products`

**查询参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| keyword | string | 是 | 搜索关键词 |
| page | number | 否 | 页码，默认1 |
| pageSize | number | 否 | 每页数量，默认20 |
| categoryId | number | 否 | 分类ID |
| minPrice | number | 否 | 最低价格 |
| maxPrice | number | 否 | 最高价格 |
| sortBy | string | 否 | 排序：price_asc, price_desc, relevance |

### 4.2 搜索用户

**GET** `/api/search/users`

**查询参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| keyword | string | 是 | 搜索关键词 |
| page | number | 否 | 页码，默认1 |
| pageSize | number | 否 | 每页数量，默认20 |

### 4.3 获取搜索建议

**GET** `/api/search/suggest`

**查询参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| keyword | string | 是 | 搜索关键词(至少2字符) |

**响应示例**:

```json
{
    "code": 200,
    "data": {
        "suggestions": ["英短蓝猫", "英短幼猫", "英短纯种"]
    }
}
```

---

## 五、管理员模块 `/api/admin`

> 所有管理员接口需要管理员权限

### 5.1 获取用户列表

**GET** `/api/admin/users`

**请求头**:
```
Authorization: Bearer <admin_token>
```

**查询参数**:
- `page`: 页码，默认1
- `pageSize`: 每页数量，默认20

### 5.2 调整用户信誉度

**PUT** `/api/admin/user/reputation`

**请求头**:
```
Authorization: Bearer <admin_token>
```

**请求参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| userId | number | 是 | 用户ID |
| delta | number | 是 | 变化值(正数提升，负数降低) |

### 5.3 获取所有商品

**GET** `/api/admin/products`

**请求头**:
```
Authorization: Bearer <admin_token>
```

**查询参数**:
- `page`: 页码，默认1
- `pageSize`: 每页数量，默认20
- `status`: 商品状态筛选

### 5.4 更新商品状态

**PUT** `/api/admin/product/status`

**请求头**:
```
Authorization: Bearer <admin_token>
```

**请求参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| productId | number | 是 | 商品ID |
| status | number | 是 | 状态：1-在售，2-已售，3-下架 |

### 5.5 获取所有交易

**GET** `/api/admin/transactions`

**请求头**:
```
Authorization: Bearer <admin_token>
```

**查询参数**:
- `page`: 页码，默认1
- `pageSize`: 每页数量，默认20

### 5.6 获取用户推荐权重列表

**GET** `/api/admin/user/:userId/weights`

**请求头**:
```
Authorization: Bearer <admin_token>
```

**路径参数**:
- `userId`: 用户ID

**查询参数**:
- `page`: 页码，默认1
- `pageSize`: 每页数量，默认50

### 5.7 调整用户推荐权重

**PUT** `/api/admin/user/weight`

**请求头**:
```
Authorization: Bearer <admin_token>
```

**请求参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| userId | number | 是 | 用户ID |
| productId | number | 是 | 商品ID |
| delta | number | 是 | 权重变化值(正数提升，负数降低) |

### 5.8 设置用户推荐权重

**PUT** `/api/admin/user/weight/set`

**请求头**:
```
Authorization: Bearer <admin_token>
```

**请求参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| userId | number | 是 | 用户ID |
| productId | number | 是 | 商品ID |
| weight | number | 是 | 权重值 |

### 5.9 批量调整用户推荐权重

**PUT** `/api/admin/user/weights/batch`

**请求头**:
```
Authorization: Bearer <admin_token>
```

**请求参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| userId | number | 是 | 用户ID |
| updates | array | 是 | 更新数组，每项包含productId和delta |

**请求示例**:

```json
{
    "userId": 1,
    "updates": [
        { "productId": 1, "delta": 10 },
        { "productId": 2, "delta": -5 }
    ]
}
```

### 5.10 获取系统统计

**GET** `/api/admin/stats`

**请求头**:
```
Authorization: Bearer <admin_token>
```

**响应示例**:

```json
{
    "code": 200,
    "data": {
        "userCount": 100,
        "productCount": 500,
        "sellingCount": 200,
        "soldCount": 300,
        "transactionCount": 350,
        "completedCount": 300
    }
}
```

### 5.11 获取专业列表

**GET** `/api/admin/majors`

### 5.12 获取年级列表

**GET** `/api/admin/grades`

### 5.13 获取兴趣标签列表

**GET** `/api/admin/interest-tags`

---

## 六、数据字典

### 商品状态 (status)
| 值 | 说明 |
|----|------|
| 1 | 在售 |
| 2 | 已售 |
| 3 | 下架 |

### 交易状态 (status)
| 值 | 说明 |
|----|------|
| 0 | 进行中 |
| 1 | 已完成 |
| 2 | 已取消 |

### 性别 (gender)
| 值 | 说明 |
|----|------|
| 0 | 未知 |
| 1 | 男 |
| 2 | 女 |

### 商品分类 (categories)
| ID | 名称 |
|----|------|
| 1 | 英短 |
| 2 | 美短 |
| 3 | 布偶 |
| 4 | 暹罗 |
| 5 | 波斯 |
| 6 | 缅因 |
| 7 | 蓝猫 |
| 8 | 橘猫 |
| 9 | 狸花 |
| 10 | 其他 |

### 商品标签 (product_tags)
| ID | 名称 |
|----|------|
| 1 | 已绝育 |
| 2 | 已驱虫 |
| 3 | 已打疫苗 |
| 4 | 健康 |
| 5 | 温顺 |
| 6 | 活泼 |
| 7 | 亲人 |
| 8 | 纯种 |
| 9 | 有证书 |
| 10 | 可议价 |

---

## 七、错误码说明

| 错误信息 | 说明 |
|----------|------|
| 用户名已存在 | 注册时用户名已被使用 |
| 邮箱格式不正确 | 邮箱不是北工大邮箱 |
| 用户名不存在 | 登录时用户名错误 |
| 密码错误 | 登录密码错误 |
| 未登录，请先登录 | 请求未携带Token |
| Token已过期或无效 | Token过期或格式错误 |
| 无管理员权限 | 非管理员访问管理员接口 |
| 商品不存在 | 商品ID无效 |
| 无权修改此商品 | 非商品所有者操作 |
| 该商品已下架或已售出 | 商品状态不可交易 |
| 不能购买自己的商品 | 卖家不能购买自己的商品 |
| 交易不存在 | 交易ID无效 |
| 该交易已完成或已取消 | 交易状态不可操作 |
