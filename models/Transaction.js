const db = require('../config/db');

class Transaction {
    async create(productId, buyerId) {
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();

            const [productRows] = await connection.execute(
                'SELECT * FROM products WHERE id = ? FOR UPDATE',
                [productId]
            );

            if (productRows.length === 0) {
                return { code: 404, message: '商品不存在' };
            }

            const product = productRows[0];

            if (product.status !== 1) {
                return { code: 400, message: '该商品已下架或已售出' };
            }

            if (product.seller_id === buyerId) {
                return { code: 400, message: '不能购买自己的商品' };
            }

            const transactionNo = 'TXN' + Date.now() + Math.random().toString(36).substr(2, 6).toUpperCase();

            const [result] = await connection.execute(
                `INSERT INTO transactions (transaction_no, product_id, buyer_id, seller_id, price) 
                 VALUES (?, ?, ?, ?, ?)`,
                [transactionNo, productId, buyerId, product.seller_id, product.price]
            );

            await connection.commit();

            return {
                code: 200,
                message: '交易创建成功',
                data: {
                    transactionId: result.insertId,
                    transactionNo,
                    price: product.price
                }
            };
        } catch (error) {
            await connection.rollback();
            return { code: 500, message: '创建交易失败: ' + error.message };
        } finally {
            connection.release();
        }
    }

    async complete(transactionId, userId) {
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();

            const [transRows] = await connection.execute(
                'SELECT * FROM transactions WHERE id = ? FOR UPDATE',
                [transactionId]
            );

            if (transRows.length === 0) {
                return { code: 404, message: '交易不存在' };
            }

            const transaction = transRows[0];

            if (transaction.status !== 0) {
                return { code: 400, message: '该交易已完成或已取消' };
            }

            if (transaction.buyer_id !== userId && transaction.seller_id !== userId) {
                return { code: 403, message: '无权操作此交易' };
            }

            await connection.execute(
                `UPDATE transactions SET status = 1, completed_at = NOW() WHERE id = ?`,
                [transactionId]
            );

            await connection.execute(
                'UPDATE products SET status = 2 WHERE id = ?',
                [transaction.product_id]
            );

            await connection.execute(
                'DELETE FROM user_recommend_weights WHERE product_id = ?',
                [transaction.product_id]
            );

            await connection.commit();

            return { code: 200, message: '交易完成' };
        } catch (error) {
            await connection.rollback();
            return { code: 500, message: '完成交易失败: ' + error.message };
        } finally {
            connection.release();
        }
    }

    async cancel(transactionId, userId, reason = null) {
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();

            const [transRows] = await connection.execute(
                'SELECT * FROM transactions WHERE id = ? FOR UPDATE',
                [transactionId]
            );

            if (transRows.length === 0) {
                return { code: 404, message: '交易不存在' };
            }

            const transaction = transRows[0];

            if (transaction.status !== 0) {
                return { code: 400, message: '该交易已完成或已取消' };
            }

            if (transaction.buyer_id !== userId && transaction.seller_id !== userId) {
                return { code: 403, message: '无权操作此交易' };
            }

            await connection.execute(
                `UPDATE transactions SET status = 2, cancelled_at = NOW(), cancel_reason = ? WHERE id = ?`,
                [reason, transactionId]
            );

            await connection.commit();

            return { code: 200, message: '交易已取消' };
        } catch (error) {
            await connection.rollback();
            return { code: 500, message: '取消交易失败: ' + error.message };
        } finally {
            connection.release();
        }
    }

    async getById(transactionId) {
        try {
            const [rows] = await db.execute(
                `SELECT t.*, 
                        p.title as product_title, p.description as product_description, p.images as product_images,
                        buyer.username as buyer_name, buyer.avatar as buyer_avatar,
                        seller.username as seller_name, seller.avatar as seller_avatar
                 FROM transactions t
                 JOIN products p ON t.product_id = p.id
                 JOIN users buyer ON t.buyer_id = buyer.id
                 JOIN users seller ON t.seller_id = seller.id
                 WHERE t.id = ?`,
                [transactionId]
            );

            if (rows.length === 0) {
                return { code: 404, message: '交易不存在' };
            }

            const transaction = rows[0];
            transaction.product_images = transaction.product_images ? transaction.product_images.split(',') : [];

            return {
                code: 200,
                message: '获取成功',
                data: transaction
            };
        } catch (error) {
            return { code: 500, message: '获取交易详情失败: ' + error.message };
        }
    }

    async getByNo(transactionNo) {
        try {
            const [rows] = await db.execute(
                `SELECT t.*, 
                        p.title as product_title, p.description as product_description, p.images as product_images,
                        buyer.username as buyer_name, buyer.avatar as buyer_avatar,
                        seller.username as seller_name, seller.avatar as seller_avatar
                 FROM transactions t
                 JOIN products p ON t.product_id = p.id
                 JOIN users buyer ON t.buyer_id = buyer.id
                 JOIN users seller ON t.seller_id = seller.id
                 WHERE t.transaction_no = ?`,
                [transactionNo]
            );

            if (rows.length === 0) {
                return { code: 404, message: '交易不存在' };
            }

            const transaction = rows[0];
            transaction.product_images = transaction.product_images ? transaction.product_images.split(',') : [];

            return {
                code: 200,
                message: '获取成功',
                data: transaction
            };
        } catch (error) {
            return { code: 500, message: '获取交易详情失败: ' + error.message };
        }
    }

    async getMyTransactions(userId, role = 'all', status = null, page = 1, pageSize = 20) {
        try {
            const offset = (page - 1) * pageSize;
            const conditions = [];
            const values = [];

            if (role === 'buyer') {
                conditions.push('t.buyer_id = ?');
                values.push(userId);
            } else if (role === 'seller') {
                conditions.push('t.seller_id = ?');
                values.push(userId);
            } else {
                conditions.push('(t.buyer_id = ? OR t.seller_id = ?)');
                values.push(userId, userId);
            }

            if (status !== null) {
                conditions.push('t.status = ?');
                values.push(status);
            }

            const whereClause = conditions.join(' AND ');

            const [rows] = await db.execute(
                `SELECT t.*, 
                        p.title as product_title, p.images as product_images,
                        buyer.username as buyer_name, buyer.avatar as buyer_avatar,
                        seller.username as seller_name, seller.avatar as seller_avatar
                 FROM transactions t
                 JOIN products p ON t.product_id = p.id
                 JOIN users buyer ON t.buyer_id = buyer.id
                 JOIN users seller ON t.seller_id = seller.id
                 WHERE ${whereClause}
                 ORDER BY t.created_at DESC
                 LIMIT ? OFFSET ?`,
                [...values, pageSize, offset]
            );

            const [countRows] = await db.execute(
                `SELECT COUNT(*) as total 
                 FROM transactions t
                 WHERE ${whereClause}`,
                values
            );

            const transactions = rows.map(t => ({
                ...t,
                product_images: t.product_images ? t.product_images.split(',') : []
            }));

            return {
                code: 200,
                message: '获取成功',
                data: {
                    list: transactions,
                    total: countRows[0].total,
                    page,
                    pageSize
                }
            };
        } catch (error) {
            return { code: 500, message: '获取交易列表失败: ' + error.message };
        }
    }

    async getAllTransactions(page = 1, pageSize = 20) {
        try {
            const offset = (page - 1) * pageSize;

            const [rows] = await db.execute(
                `SELECT t.*, 
                        p.title as product_title,
                        buyer.username as buyer_name,
                        seller.username as seller_name
                 FROM transactions t
                 JOIN products p ON t.product_id = p.id
                 JOIN users buyer ON t.buyer_id = buyer.id
                 JOIN users seller ON t.seller_id = seller.id
                 ORDER BY t.created_at DESC
                 LIMIT ? OFFSET ?`,
                [pageSize, offset]
            );

            const [countRows] = await db.execute(
                'SELECT COUNT(*) as total FROM transactions'
            );

            return {
                code: 200,
                message: '获取成功',
                data: {
                    list: rows,
                    total: countRows[0].total,
                    page,
                    pageSize
                }
            };
        } catch (error) {
            return { code: 500, message: '获取交易列表失败: ' + error.message };
        }
    }
}

module.exports = new Transaction();
