# 二手猫商城系统

[![CI/CD](https://github.com/sunhouy/cat-market/actions/workflows/deploy.yml/badge.svg)](https://github.com/sunhouy/cat-market/actions/workflows/deploy.yml)

## 项目简介

这是二手猫商城系统，后端和算法已经集成。

## 技术栈

- **运行环境**: Node.js >= 14.x
- **Web框架**: Express.js
- **数据库**: MySQL 8.0+
- **认证**: JWT (JSON Web Token)
- **密码加密**: bcryptjs

## 项目结构

```
cat-market/
├── config/
│   └── db.js              # 数据库连接配置
├── middleware/
│   └── auth.js            # JWT认证中间件
├── models/
│   ├── User.js            # 用户模型
│   ├── Product.js         # 商品模型
│   ├── Transaction.js     # 交易模型
│   └── RecommendWeight.js # 推荐权重模型
├── routes/
│   ├── auth.js            # 认证相关路由
│   ├── products.js        # 商品相关路由
│   ├── transactions.js    # 交易相关路由
│   ├── admin.js           # 管理员路由
│   └── search.js          # 搜索路由
├── scripts/
│   ├── init.sql           # 数据库初始化SQL
│   └── initDatabase.js    # 数据库初始化脚本
├── uploads/               # 上传文件目录
├── .env.example           # 环境变量示例
├── package.json
├── server.js              # 服务入口
└── README.md
```


## 主要功能

### 用户
- 用户注册（仅支持 @emails.bjut.edu.cn 和 @bjut.edu.cn 邮箱）
- 用户登录（返回JWT Token）
- 个人信息管理（专业、年级、性别、兴趣标签）
- 用户关注/取消关注
- 信誉度系统

### 商品
- 商品发布（标题、描述、价格、新旧程度、分类、标签、联系方式等）
- 商品图片上传（最多9张）
- 商品列表（支持分类、价格区间筛选）
- 商品详情（含浏览量统计）
- 商品收藏
- 商品状态管理（在售/已售/下架）
- 个性化推荐（基于权重算法）

### 交易
- 创建交易
- 完成交易
- 取消交易
- 交易记录查询

### 搜索
- 商品关键字搜索（支持全文检索）
- 用户搜索
- 搜索建议

### 管理员
- 用户管理
- 商品管理
- 交易管理
- 推荐权重管理
- 信誉度调整
- 系统统计

## 推荐算法

系统为每个用户维护一个推荐权重表，存储该用户对所有商品的权重值。

- 新用户注册时，自动初始化所有在售商品的权重（默认为商品基础权重）
- 新商品发布时，自动为所有用户初始化该商品的权重
- 管理员可调整用户对特定商品的权重
- 推荐列表按权重降序排列

## 数据库设计

### 数据表

| 表名 | 说明 |
|------|------|
| users | 用户表 |
| products | 商品表 |
| categories | 商品分类表 |
| product_tags | 商品标签表 |
| product_favorites | 商品收藏表 |
| user_follows | 用户关注表 |
| transactions | 交易记录表 |
| user_recommend_weights | 用户推荐权重表 |
| majors | 专业表 |
| grades | 年级表 |
| interest_tags | 兴趣标签表 |

## 管理员账户

- 用户名：`admin`
- 密码：`admin123`

## API文档

[API_DOCUMENTATION.md](./API_DOCUMENTATION.md)

## 安全说明

- 密码使用 bcrypt 加密存储
- API使用 JWT 进行身份认证
- 邮箱格式前后端双重验证
- 管理员接口需要管理员权限

## 开发说明

### 代码规范
- 使用 ES6+ 语法
- 异步操作使用 async/await
- 数据库操作使用连接池
- 错误统一处理

### 目录规范
- models：数据模型层，处理数据库操作
- routes：路由层，处理HTTP请求
- middleware：中间件，处理认证等通用逻辑
- config：配置文件
- scripts：脚本文件

## CI/CD 部署

### 触发条件

- 推送到 `main` 分支会自动触发 CI/CD（`.github/workflows/deploy.yml`）
- 支持手动触发：GitHub Actions -> workflow_dispatch

### 流水线内容

- CI：代码拉取 -> `npm ci` -> `npm test`（Jest）-> `npm run lint:ci`（ESLint）-> 打包制品 `cat-market-<gitsha12>.tgz` 并上传为 Artifact
- CD：通过 SSH 上传制品到服务器 -> release 目录部署 -> PM2 cluster 模式滚动更新（零停机）-> 健康检查 `GET /api/health` -> 失败自动回滚并告警 -> 成功输出服务地址与版本号

### 必需 Secrets（GitHub 仓库 Settings -> Secrets and variables -> Actions）

- `SERVER_HOST` / `SERVER_USER` / `SERVER_PASSWORD`：目标服务器 SSH 连接信息
- `DEPLOY_BASE_DIR`：服务器部署根目录（默认 `/www/wwwroot/cat-market`）
- `APP_PORT`：服务端口（默认 `3000`）
- `SERVICE_URL`：对外可访问地址（部署成功后会输出）
- `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME`：数据库连接配置
- `JWT_SECRET` / `JWT_EXPIRES_IN`：JWT 配置
- `PM2_INSTANCES`：PM2 集群实例数（默认 `2`）
- `ALERT_WEBHOOK_URL`：告警 Webhook（可选，HTTP POST JSON）

### 回滚步骤

- 自动回滚：部署阶段任意步骤失败（安装依赖、启动、健康检查）会自动切回上一个 `current` 版本并重载 PM2
- 手动回滚（服务器执行）：
  - `ls -1dt <DEPLOY_BASE_DIR>/releases/* | head`
  - `ln -sfn <DEPLOY_BASE_DIR>/releases/<目标版本> <DEPLOY_BASE_DIR>/current`
  - `cd <DEPLOY_BASE_DIR>/current && pm2 startOrReload ecosystem.config.js --update-env`

### 日志查看

- CI/CD 日志：GitHub Actions -> 对应 workflow run
- 服务器运行日志：`pm2 logs cat-market-server`
- 健康检查接口：`GET /api/health`（返回版本号与 `git_sha`）
