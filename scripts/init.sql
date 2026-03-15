CREATE DATABASE IF NOT EXISTS cat_market DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE cat_market;

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    major INT DEFAULT NULL COMMENT '专业序号',
    grade INT DEFAULT NULL COMMENT '年级序号',
    gender INT DEFAULT NULL COMMENT '性别: 0-未知, 1-男, 2-女',
    interest_tags VARCHAR(255) DEFAULT NULL COMMENT '兴趣标签，逗号分隔的序号',
    avatar VARCHAR(255) DEFAULT NULL,
    reputation INT DEFAULT 100 COMMENT '信誉度，默认100',
    follower_count INT DEFAULT 0 COMMENT '关注量',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    last_login TIMESTAMP NULL,
    is_admin TINYINT DEFAULT 0,
    INDEX idx_username (username),
    INDEX idx_email (email),
    INDEX idx_reputation (reputation)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 商品分类表
CREATE TABLE IF NOT EXISTS categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL,
    description VARCHAR(255) DEFAULT NULL,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 商品标签表
CREATE TABLE IF NOT EXISTS product_tags (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 商品表
CREATE TABLE IF NOT EXISTS products (
    id INT PRIMARY KEY AUTO_INCREMENT,
    seller_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL,
    condition_level INT DEFAULT 5 COMMENT '新旧程度: 1-10',
    category_id INT DEFAULT NULL,
    tags VARCHAR(255) DEFAULT NULL COMMENT '标签序号，逗号分隔',
    contact_info VARCHAR(255) NOT NULL COMMENT '联系方式',
    online_service VARCHAR(100) DEFAULT NULL COMMENT '在线客服联系方式',
    publish_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expire_time TIMESTAMP NULL COMMENT '有效期限',
    view_count INT DEFAULT 0 COMMENT '浏览量',
    favorite_count INT DEFAULT 0 COMMENT '收藏量',
    status TINYINT DEFAULT 1 COMMENT '状态: 1-在售, 2-已售, 3-下架',
    base_weight INT DEFAULT 100 COMMENT '商品基础权重',
    images VARCHAR(1000) DEFAULT NULL COMMENT '商品图片，逗号分隔',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    INDEX idx_seller (seller_id),
    INDEX idx_category (category_id),
    INDEX idx_status (status),
    INDEX idx_publish_time (publish_time),
    INDEX idx_price (price),
    FULLTEXT INDEX ft_title_desc (title, description)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 用户关注表
CREATE TABLE IF NOT EXISTS user_follows (
    id INT PRIMARY KEY AUTO_INCREMENT,
    follower_id INT NOT NULL COMMENT '关注者',
    following_id INT NOT NULL COMMENT '被关注者',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uk_follow (follower_id, following_id),
    INDEX idx_following (following_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 商品收藏表
CREATE TABLE IF NOT EXISTS product_favorites (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    UNIQUE KEY uk_favorite (user_id, product_id),
    INDEX idx_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 交易记录表
CREATE TABLE IF NOT EXISTS transactions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    transaction_no VARCHAR(50) NOT NULL UNIQUE COMMENT '交易编号',
    product_id INT NOT NULL,
    buyer_id INT NOT NULL,
    seller_id INT NOT NULL,
    price DECIMAL(10, 2) NOT NULL COMMENT '交易价格',
    status TINYINT DEFAULT 0 COMMENT '状态: 0-进行中, 1-已完成, 2-已取消',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    cancelled_at TIMESTAMP NULL,
    cancel_reason VARCHAR(255) DEFAULT NULL,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_buyer (buyer_id),
    INDEX idx_seller (seller_id),
    INDEX idx_product (product_id),
    INDEX idx_status (status),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 用户推荐权重表
CREATE TABLE IF NOT EXISTS user_recommend_weights (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    weight INT DEFAULT 100 COMMENT '推荐权重',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    UNIQUE KEY uk_user_product (user_id, product_id),
    INDEX idx_user (user_id),
    INDEX idx_weight (weight)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 专业表
CREATE TABLE IF NOT EXISTS majors (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 年级表
CREATE TABLE IF NOT EXISTS grades (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(20) NOT NULL,
    year INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 兴趣标签表
CREATE TABLE IF NOT EXISTS interest_tags (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 插入默认分类
INSERT INTO categories (name, description, sort_order) VALUES
('教材教辅', '各类教材、辅导书、习题集等', 1),
('专业书籍', '各专业课程所需参考书、专著等', 2),
('小说文学', '小说、散文、诗歌、文学作品等', 3),
('考试资料', '考研、四六级、资格证考试等备考资料', 4),
('杂志期刊', '各类杂志、学术期刊、报纸等', 5),
('手机', '智能手机、功能机等', 6),
('笔记本电脑', '笔记本、超极本、游戏本等', 7),
('平板电脑', 'iPad、安卓平板、二合一平板等', 8),
('耳机', '有线耳机、蓝牙耳机、头戴式耳机等', 9),
('充电宝', '移动电源、充电宝等', 10),
('U盘', 'U盘、移动硬盘等存储设备', 11),
('手机壳', '手机保护壳、贴膜等配件', 12),
('台灯', '学习台灯、护眼灯、床头灯等', 13),
('床上桌', '宿舍床上用桌、折叠桌等', 14),
('衣架', '晾衣架、衣帽架、裤架等', 15),
('收纳盒', '桌面收纳、衣物收纳、杂物收纳盒等', 16),
('自行车', '山地车、公路车、折叠车等', 17),
('电动车', '电动自行车、滑板车等', 18),
('篮球', '篮球、篮球配件等', 19),
('羽毛球', '羽毛球拍、羽毛球、网柱等', 20),
('瑜伽垫', '瑜伽垫、健身垫等', 21),
('哑铃', '哑铃、杠铃、壶铃等力量训练器材', 22),
('T恤', '短袖T恤、长袖T恤、文化衫等', 23),
('衬衫', '长袖衬衫、短袖衬衫、休闲衬衫等', 24),
('外套', '夹克、风衣、棉服、羽绒服等', 25),
('裤子', '牛仔裤、休闲裤、运动裤等', 26),
('裙子', '半身裙、连衣裙等', 27),
('鞋子', '运动鞋、休闲鞋、皮鞋、拖鞋等', 28),
('洗衣机', '宿舍用小型洗衣机、洗衣机等', 29),
('电风扇', '台扇、落地扇、空调扇等', 30),
('吹风机', '电吹风、美发造型器等', 31),
('电煮锅', '电煮锅、电热锅、小火锅等', 32),
('热水壶', '电热水壶、烧水壶等', 33),
('吉他', '民谣吉他、古典吉他、电吉他等', 34),
('尤克里里', '尤克里里、小吉他等', 35),
('数码相机', '卡片机、单反、微单等', 36),
('美妆护肤', '化妆品、护肤品、化妆工具等', 37),
('洗护用品', '洗发水、沐浴露、牙膏等日化用品', 38),
('零食饮料', '零食、饮料、方便食品等', 39),
('校园卡套', '校园卡卡套、证件套等', 40),
('文具', '笔、本子、文件夹、胶带等', 41),
('宿舍装饰', '墙纸、海报、挂件、绿植等', 42),
('拼图', '拼图玩具', 43),
('棋牌', '象棋、围棋、扑克牌、桌游等', 44),
('游戏卡带', 'Switch、PS、Xbox等游戏卡带', 45),
('周边', '动漫、游戏、明星等周边产品', 46),
('电动车电池', '电动车电池、充电器', 47),
('自行车锁', '自行车锁、链条锁等', 48),
('雨伞', '雨伞、遮阳伞', 49),
('收纳箱', '塑料收纳箱、布艺收纳箱等', 50),
('全身镜', '穿衣镜、落地镜等', 51);

-- 插入默认商品标签
INSERT INTO product_tags (name) VALUES
('全新'),
('几乎全新'),
('轻微使用痕迹'),
('明显磨损'),
('有瑕疵'),
('功能正常'),
('需要维修'),
('包邮'),
('可小刀'),
('急售'),
('正版'),
('复印版'),
('课堂笔记'),
('划重点'),
('考研'),
('四六级'),
('雅思托福'),
('教师资格证'),
('公务员考试'),
('计算机二级'),
('高数'),
('英语'),
('思政'),
('机械'),
('计算机'),
('法学'),
('医学'),
('经济学'),
('文学'),
('艺术'),
('包邮'),
('可自提'),
('仅限校内交易'),
('送配套资料'),
('送配件'),
('已消毒'),
('九成新'),
('八五新'),
('七成新'),
('五成新以下');

-- 插入默认专业
INSERT INTO majors (name, code) VALUES
('计算机科学与技术', 'CS'),
('软件工程', 'SE'),
('机器人工程', 'RE'),
('信息安全', 'IS'),
('人工智能', 'AI'),
('电子信息工程', 'EE'),
('通信工程', 'CE'),
('自动化', 'AU'),
('机械工程', 'ME'),
('土木工程', 'CV'),
('其他', 'OT');

-- 插入默认年级
INSERT INTO grades (name, year) VALUES
('大一', 1),
('大二', 2),
('大三', 3),
('大四', 4),
('研一', 5),
('研二', 6),
('研三', 7),
('博士', 8),
('已毕业', 9);

-- 插入默认兴趣标签
INSERT INTO interest_tags (name) VALUES
('教材'),
('考研资料'),
('小说'),
('文学'),
('计算机'),
('外语'),
('考试'),
('课外书'),
('电子数码'),
('手机'),
('电脑'),
('平板'),
('耳机'),
('配件'),
('日用百货'),
('台灯'),
('收纳'),
('床上用品'),
('交通工具'),
('自行车'),
('电动车'),
('运动健身'),
('篮球'),
('跑步'),
('健身'),
('羽毛球'),
('服饰穿搭'),
('男装'),
('女装'),
('鞋子'),
('包包'),
('电器'),
('洗衣机'),
('小电器'),
('吹风机'),
('音乐'),
('吉他'),
('乐器'),
('摄影'),
('相机'),
('美妆'),
('护肤'),
('零食'),
('游戏'),
('桌游'),
('卡牌'),
('switch'),
('宿舍神器'),
('装饰品'),
('二手书'),
('电子产品'),
('生活电器'),
('运动器材'),
('特价好物'),
('急需品'),
('免费赠送');

-- 创建管理员账户 (密码: admin123)
INSERT INTO users (username, password, email, is_admin, reputation) VALUES
('admin', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZRGdjGj/n3.iW8jY9I6V3KlMvZ9K2', 'admin@bjut.edu.cn', 1, 999);
