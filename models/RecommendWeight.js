const db = require('../config/db');

class RecommendWeight {
    async updateWeight(userId, productId, delta) {
        try {
            const [existing] = await db.execute(
                'SELECT weight FROM user_recommend_weights WHERE user_id = ? AND product_id = ?',
                [userId, productId]
            );

            if (existing.length === 0) {
                const [product] = await db.execute(
                    'SELECT base_weight FROM products WHERE id = ?',
                    [productId]
                );
                if (product.length === 0) {
                    return { code: 404, message: '商品不存在' };
                }
                const newWeight = Math.max(0, product[0].base_weight + delta);
                await db.execute(
                    'INSERT INTO user_recommend_weights (user_id, product_id, weight) VALUES (?, ?, ?)',
                    [userId, productId, newWeight]
                );
                return { code: 200, message: '权重创建成功', data: { weight: newWeight } };
            }

            const currentWeight = existing[0].weight;
            const newWeight = Math.max(0, currentWeight + delta);

            await db.execute(
                'UPDATE user_recommend_weights SET weight = ? WHERE user_id = ? AND product_id = ?',
                [newWeight, userId, productId]
            );

            return { code: 200, message: '权重更新成功', data: { weight: newWeight } };
        } catch (error) {
            return { code: 500, message: '更新权重失败: ' + error.message };
        }
    }

    async setWeight(userId, productId, weight) {
        try {
            const [existing] = await db.execute(
                'SELECT id FROM user_recommend_weights WHERE user_id = ? AND product_id = ?',
                [userId, productId]
            );

            if (existing.length === 0) {
                await db.execute(
                    'INSERT INTO user_recommend_weights (user_id, product_id, weight) VALUES (?, ?, ?)',
                    [userId, productId, weight]
                );
            } else {
                await db.execute(
                    'UPDATE user_recommend_weights SET weight = ? WHERE user_id = ? AND product_id = ?',
                    [weight, userId, productId]
                );
            }

            return { code: 200, message: '权重设置成功', data: { weight } };
        } catch (error) {
            return { code: 500, message: '设置权重失败: ' + error.message };
        }
    }

    async batchUpdateWeight(userId, updates) {
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();

            for (const update of updates) {
                const { productId, delta } = update;
                
                const [existing] = await connection.execute(
                    'SELECT weight FROM user_recommend_weights WHERE user_id = ? AND product_id = ?',
                    [userId, productId]
                );

                if (existing.length > 0) {
                    const newWeight = Math.max(0, existing[0].weight + delta);
                    await connection.execute(
                        'UPDATE user_recommend_weights SET weight = ? WHERE user_id = ? AND product_id = ?',
                        [newWeight, userId, productId]
                    );
                }
            }

            await connection.commit();
            return { code: 200, message: '批量更新成功' };
        } catch (error) {
            await connection.rollback();
            return { code: 500, message: '批量更新失败: ' + error.message };
        } finally {
            connection.release();
        }
    }

    async getUserWeights(userId, page = 1, pageSize = 50) {
        try {
            const offset = (page - 1) * pageSize;

            const [rows] = await db.execute(
                `SELECT urw.product_id, urw.weight, p.title, p.price, p.images, p.status
                 FROM user_recommend_weights urw
                 JOIN products p ON urw.product_id = p.id
                 WHERE urw.user_id = ?
                 ORDER BY urw.weight DESC
                 LIMIT ? OFFSET ?`,
                [userId, pageSize, offset]
            );

            const [countRows] = await db.execute(
                'SELECT COUNT(*) as total FROM user_recommend_weights WHERE user_id = ?',
                [userId]
            );

            const weights = rows.map(w => ({
                ...w,
                images: w.images ? w.images.split(',') : []
            }));

            return {
                code: 200,
                message: '获取成功',
                data: {
                    list: weights,
                    total: countRows[0].total,
                    page,
                    pageSize
                }
            };
        } catch (error) {
            return { code: 500, message: '获取权重列表失败: ' + error.message };
        }
    }

    async initializeForNewProduct(productId, baseWeight = 100) {
        try {
            await db.execute(
                `INSERT INTO user_recommend_weights (user_id, product_id, weight) 
                 SELECT id, ?, ? FROM users`,
                [productId, baseWeight]
            );
            return { code: 200, message: '初始化成功' };
        } catch (error) {
            return { code: 500, message: '初始化失败: ' + error.message };
        }
    }

    async initializeForNewUser(userId) {
        try {
            const [products] = await db.execute(
                'SELECT id, base_weight FROM products WHERE status = 1'
            );

            if (products.length > 0) {
                const values = products.map(p => [userId, p.id, p.base_weight]);
                await db.query(
                    'INSERT INTO user_recommend_weights (user_id, product_id, weight) VALUES ?',
                    [values]
                );
            }

            return { code: 200, message: '初始化成功' };
        } catch (error) {
            return { code: 500, message: '初始化失败: ' + error.message };
        }
    }
}

module.exports = new RecommendWeight();
