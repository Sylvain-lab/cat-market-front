require('dotenv').config();
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function initDatabase() {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 3306,
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        multipleStatements: true
    });

    try {
        console.log('正在初始化数据库...');
        
        const sqlFile = path.join(__dirname, 'init.sql');
        const sql = fs.readFileSync(sqlFile, 'utf8');
        
        await connection.query(sql);
        
        console.log('数据库初始化成功！');
        console.log('已创建以下表：');
        console.log('- users (用户表)');
        console.log('- categories (商品分类表)');
        console.log('- product_tags (商品标签表)');
        console.log('- products (商品表)');
        console.log('- user_follows (用户关注表)');
        console.log('- product_favorites (商品收藏表)');
        console.log('- transactions (交易记录表)');
        console.log('- user_recommend_weights (用户推荐权重表)');
        console.log('- majors (专业表)');
        console.log('- grades (年级表)');
        console.log('- interest_tags (兴趣标签表)');
        console.log('\n默认管理员账户：');
        console.log('用户名: admin');
        console.log('密码: admin123');
        
    } catch (error) {
        console.error('数据库初始化失败:', error.message);
        throw error;
    } finally {
        await connection.end();
    }
}

initDatabase().catch(console.error);
