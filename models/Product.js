const db = require('../config/db');

class Product {
    async create(sellerId, productData) {
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();

            const {
                title,
                description,
                price,
                conditionLevel,
                categoryId,
                tags,
                contactInfo,
                onlineService,
                expireDays = 30,
                images
            } = productData;

            const expireTime = new Date();
            expireTime.setDate(expireTime.getDate() + expireDays);

            const tagsStr = tags ? tags.join(',') : null;
            const imagesStr = images ? images.join(',') : null;

            const [result] = await connection.execute(
                `INSERT INTO products 
                (seller_id, title, description, price, condition_level, category_id, tags, 
                 contact_info, online_service, expire_time, images) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [sellerId, title, description, price, conditionLevel, categoryId, tagsStr, 
                 contactInfo, onlineService, expireTime, imagesStr]
            );

            const productId = result.insertId;

            await connection.execute(
                `INSERT INTO user_recommend_weights (user_id, product_id, weight) 
                 SELECT id, ?, 100 FROM users`,
                [productId]
            );

            await connection.commit();

            return {
                code: 200,
                message: '商品发布成功',
                data: { productId, expireTime }
            };
        } catch (error) {
            await connection.rollback();
            return { code: 500, message: '发布商品失败: ' + error.message };
        } finally {
            connection.release();
        }
    }

    async getById(productId, userId = null) {
        try {
            const [rows] = await db.execute(
                `SELECT p.*, u.username as seller_name, u.avatar as seller_avatar, u.reputation as seller_reputation,
                        c.name as category_name
                 FROM products p
                 JOIN users u ON p.seller_id = u.id
                 LEFT JOIN categories c ON p.category_id = c.id
                 WHERE p.id = ?`,
                [productId]
            );

            if (rows.length === 0) {
                return { code: 404, message: '商品不存在' };
            }

            const product = rows[0];

            await db.execute(
                'UPDATE products SET view_count = view_count + 1 WHERE id = ?',
                [productId]
            );
            product.view_count += 1;

            let isFavorited = false;
            if (userId) {
                const [favRows] = await db.execute(
                    'SELECT id FROM product_favorites WHERE user_id = ? AND product_id = ?',
                    [userId, productId]
                );
                isFavorited = favRows.length > 0;
            }

            return {
                code: 200,
                message: '获取成功',
                data: {
                    ...product,
                    tags: product.tags ? product.tags.split(',').map(Number) : [],
                    images: product.images ? product.images.split(',') : [],
                    is_favorited: isFavorited
                }
            };
        } catch (error) {
            return { code: 500, message: '获取商品失败: ' + error.message };
        }
    }

    async update(productId, sellerId, updateData) {
        try {
            const [productRows] = await db.execute(
                'SELECT seller_id FROM products WHERE id = ?',
                [productId]
            );

            if (productRows.length === 0) {
                return { code: 404, message: '商品不存在' };
            }

            if (productRows[0].seller_id !== sellerId) {
                return { code: 403, message: '无权修改此商品' };
            }

            const allowedFields = ['title', 'description', 'price', 'condition_level', 
                                   'category_id', 'tags', 'contact_info', 'online_service', 'images'];
            const updates = [];
            const values = [];

            for (const [key, value] of Object.entries(updateData)) {
                const dbKey = key === 'conditionLevel' ? 'condition_level' : 
                              key === 'categoryId' ? 'category_id' : 
                              key === 'contactInfo' ? 'contact_info' : 
                              key === 'onlineService' ? 'online_service' : key;
                
                if (allowedFields.includes(dbKey)) {
                    updates.push(`${dbKey} = ?`);
                    if (dbKey === 'tags' && Array.isArray(value)) {
                        values.push(value.join(','));
                    } else if (dbKey === 'images' && Array.isArray(value)) {
                        values.push(value.join(','));
                    } else {
                        values.push(value);
                    }
                }
            }

            if (updates.length === 0) {
                return { code: 400, message: '没有可更新的字段' };
            }

            values.push(productId);
            await db.execute(
                `UPDATE products SET ${updates.join(', ')} WHERE id = ?`,
                values
            );

            return { code: 200, message: '更新成功' };
        } catch (error) {
            return { code: 500, message: '更新失败: ' + error.message };
        }
    }

    async updateStatus(productId, sellerId, status) {
        try {
            const [productRows] = await db.execute(
                'SELECT seller_id FROM products WHERE id = ?',
                [productId]
            );

            if (productRows.length === 0) {
                return { code: 404, message: '商品不存在' };
            }

            if (productRows[0].seller_id !== sellerId) {
                return { code: 403, message: '无权操作此商品' };
            }

            await db.execute(
                'UPDATE products SET status = ? WHERE id = ?',
                [status, productId]
            );

            const statusText = status === 1 ? '在售' : status === 2 ? '已售' : '下架';
            return { code: 200, message: `商品已${statusText}` };
        } catch (error) {
            return { code: 500, message: '操作失败: ' + error.message };
        }
    }

    async getList(filters = {}, page = 1, pageSize = 20) {
        try {
            const conditions = ['p.status = 1'];
            const values = [];

            if (filters.categoryId) {
                conditions.push('p.category_id = ?');
                values.push(filters.categoryId);
            }

            if (filters.sellerId) {
                conditions.push('p.seller_id = ?');
                values.push(filters.sellerId);
            }

            if (filters.minPrice) {
                conditions.push('p.price >= ?');
                values.push(filters.minPrice);
            }

            if (filters.maxPrice) {
                conditions.push('p.price <= ?');
                values.push(filters.maxPrice);
            }

            if (filters.conditionLevel) {
                conditions.push('p.condition_level >= ?');
                values.push(filters.conditionLevel);
            }

            const whereClause = conditions.join(' AND ');
            const offset = (page - 1) * pageSize;

            let orderBy = 'p.publish_time DESC';
            if (filters.sortBy === 'price_asc') {
                orderBy = 'p.price ASC';
            } else if (filters.sortBy === 'price_desc') {
                orderBy = 'p.price DESC';
            } else if (filters.sortBy === 'view_count') {
                orderBy = 'p.view_count DESC';
            }

            const [rows] = await db.execute(
                `SELECT p.id, p.title, p.price, p.condition_level, p.category_id, 
                        p.view_count, p.favorite_count, p.images, p.publish_time,
                        u.username as seller_name, u.avatar as seller_avatar, u.reputation as seller_reputation,
                        c.name as category_name
                 FROM products p
                 JOIN users u ON p.seller_id = u.id
                 LEFT JOIN categories c ON p.category_id = c.id
                 WHERE ${whereClause}
                 ORDER BY ${orderBy}
                 LIMIT ? OFFSET ?`,
                [...values, pageSize, offset]
            );

            const [countRows] = await db.execute(
                `SELECT COUNT(*) as total FROM products p WHERE ${whereClause}`,
                values
            );

            const products = rows.map(p => ({
                ...p,
                images: p.images ? p.images.split(',') : []
            }));

            return {
                code: 200,
                message: '获取成功',
                data: {
                    list: products,
                    total: countRows[0].total,
                    page,
                    pageSize
                }
            };
        } catch (error) {
            return { code: 500, message: '获取商品列表失败: ' + error.message };
        }
    }

    async getRecommendList(userId, page = 1, pageSize = 20) {
        try {
            const toIdSet = (csv) => {
                if (!csv || typeof csv !== 'string') return new Set();
                return new Set(
                    csv
                        .split(',')
                        .map(s => s.trim())
                        .filter(Boolean)
                        .map(s => Number(s))
                        .filter(n => Number.isFinite(n))
                );
            };

            const jaccard = (aSet, bSet) => {
                if (!aSet || !bSet || aSet.size === 0 || bSet.size === 0) return 0;
                let inter = 0;
                for (const v of aSet) {
                    if (bSet.has(v)) inter += 1;
                }
                const union = aSet.size + bSet.size - inter;
                if (union <= 0) return 0;
                return inter / union;
            };

            const safeNumber = (v, fallback = 0) => {
                const n = Number(v);
                return Number.isFinite(n) ? n : fallback;
            };

            const now = new Date();

            const [userRows] = await db.execute(
                'SELECT id, major, grade, interest_tags FROM users WHERE id = ?',
                [userId]
            );
            if (userRows.length === 0) {
                return { code: 404, message: '用户不存在' };
            }
            const user = userRows[0];
            const userInterestTags = toIdSet(user.interest_tags);

            const [productRows] = await db.execute(
                `SELECT p.id, p.seller_id, p.title, p.price, p.condition_level, p.category_id,
                        p.view_count, p.favorite_count, p.images, p.publish_time, p.tags, p.base_weight,
                        u.username as seller_name, u.avatar as seller_avatar, u.reputation as seller_reputation,
                        u.major as seller_major, u.grade as seller_grade,
                        c.name as category_name,
                        COALESCE(urw.weight, p.base_weight) as weight
                 FROM products p
                 JOIN users u ON p.seller_id = u.id
                 LEFT JOIN categories c ON p.category_id = c.id
                 LEFT JOIN user_recommend_weights urw ON urw.product_id = p.id AND urw.user_id = ?
                 WHERE p.status = 1
                   AND p.seller_id != ?
                   AND (p.expire_time IS NULL OR p.expire_time > NOW())
                 ORDER BY p.publish_time DESC
                 LIMIT 2000`,
                [userId, userId]
            );

            const productsById = new Map();
            for (const row of productRows) {
                productsById.set(row.id, {
                    ...row,
                    images: row.images ? row.images.split(',') : [],
                    tagSet: toIdSet(row.tags),
                    publish_time: row.publish_time ? new Date(row.publish_time) : null
                });
            }
            const [interactionRows] = await db.execute(
                `SELECT user_id, product_id, created_at, action FROM (
                    SELECT user_id, product_id, created_at, 'favorite' as action FROM product_favorites
                    UNION ALL
                    SELECT buyer_id as user_id, product_id, created_at, 'purchase' as action
                    FROM transactions
                    WHERE status IN (0, 1)
                 ) t
                 WHERE created_at >= DATE_SUB(NOW(), INTERVAL 180 DAY)`
            );

            const userItems = new Map();
            const itemUsers = new Map();
            const userHistoryStrength = new Map();

            const interactionStrength = (action, createdAt) => {
                const base = action === 'purchase' ? 1.0 : 0.7;
                const t = createdAt ? new Date(createdAt) : null;
                if (!t || Number.isNaN(t.getTime())) return base * 0.5;
                const days = Math.max(0, (now.getTime() - t.getTime()) / (24 * 60 * 60 * 1000));
                const decay = Math.exp(-days / 45);
                return base * decay;
            };

            for (const row of interactionRows) {
                const uId = safeNumber(row.user_id, null);
                const pId = safeNumber(row.product_id, null);
                if (!uId || !pId) continue;

                if (!userItems.has(uId)) userItems.set(uId, new Set());
                userItems.get(uId).add(pId);

                if (!itemUsers.has(pId)) itemUsers.set(pId, new Set());
                itemUsers.get(pId).add(uId);

                if (uId === userId) {
                    const strength = interactionStrength(row.action, row.created_at);
                    const prev = userHistoryStrength.get(pId) || 0;
                    if (strength > prev) userHistoryStrength.set(pId, strength);
                }
            }

            const userHistorySet = new Set(userHistoryStrength.keys());

            const historyCategoryCount = new Map();
            const historyTagCount = new Map();
            if (userHistorySet.size > 0) {
                const historyIds = [...userHistorySet].filter(id => Number.isFinite(id));
                const placeholders = historyIds.map(() => '?').join(',');
                const [historyMetaRows] = await db.execute(
                    `SELECT id, category_id, tags FROM products WHERE id IN (${placeholders})`,
                    historyIds
                );
                for (const row of historyMetaRows) {
                    if (row.category_id) {
                        historyCategoryCount.set(
                            row.category_id,
                            (historyCategoryCount.get(row.category_id) || 0) + 1
                        );
                    }
                    const tags = toIdSet(row.tags);
                    for (const t of tags) {
                        historyTagCount.set(t, (historyTagCount.get(t) || 0) + 1);
                    }
                }
            }

            const maxCategoryCount = Math.max(0, ...historyCategoryCount.values());
            const maxTagCount = Math.max(0, ...historyTagCount.values());

            const cfScores = new Map();
            if (userHistoryStrength.size > 0) {
                for (const [histPid, strength] of userHistoryStrength.entries()) {
                    const usersForItem = itemUsers.get(histPid);
                    if (!usersForItem || usersForItem.size === 0) continue;
                    const popI = usersForItem.size;
                    for (const otherUserId of usersForItem) {
                        const itemsOfUser = userItems.get(otherUserId);
                        if (!itemsOfUser || itemsOfUser.size === 0) continue;
                        for (const candidatePid of itemsOfUser) {
                            if (candidatePid === histPid) continue;
                            if (userHistorySet.has(candidatePid)) continue;
                            if (!productsById.has(candidatePid)) continue;
                            const popJ = itemUsers.get(candidatePid)?.size || 1;
                            const inc = strength / Math.sqrt(popI * popJ);
                            cfScores.set(candidatePid, (cfScores.get(candidatePid) || 0) + inc);
                        }
                    }
                }
            }

            const maxCf = Math.max(0, ...cfScores.values());

            let maxPopularity = 0;
            for (const p of productsById.values()) {
                const popularity = Math.log1p(safeNumber(p.view_count)) + 2 * Math.log1p(safeNumber(p.favorite_count));
                if (popularity > maxPopularity) maxPopularity = popularity;
            }

            const candidates = [];
            for (const p of productsById.values()) {
                if (userHistorySet.has(p.id)) continue;

                const cf = maxCf > 0 ? (cfScores.get(p.id) || 0) / maxCf : 0;

                const categoryAffinity =
                    maxCategoryCount > 0 && p.category_id
                        ? (historyCategoryCount.get(p.category_id) || 0) / maxCategoryCount
                        : 0;

                let tagAffinity = 0;
                if (maxTagCount > 0 && p.tagSet.size > 0) {
                    let sum = 0;
                    for (const t of p.tagSet) {
                        sum += (historyTagCount.get(t) || 0) / maxTagCount;
                    }
                    tagAffinity = sum / p.tagSet.size;
                }

                const interestMatch = jaccard(userInterestTags, p.tagSet);
                const content = 0.5 * interestMatch + 0.3 * categoryAffinity + 0.2 * tagAffinity;

                const popularityRaw = Math.log1p(safeNumber(p.view_count)) + 2 * Math.log1p(safeNumber(p.favorite_count));
                const popularity = maxPopularity > 0 ? popularityRaw / maxPopularity : 0;

                let recency = 0.5;
                if (p.publish_time && !Number.isNaN(p.publish_time.getTime())) {
                    const daysOld = Math.max(0, (now.getTime() - p.publish_time.getTime()) / (24 * 60 * 60 * 1000));
                    recency = Math.exp(-daysOld / 30);
                }

                let score = 0.55 * cf + 0.25 * content + 0.15 * popularity + 0.05 * recency;

                if (user.major && p.seller_major && user.major === p.seller_major) score *= 1.1;
                if (user.grade && p.seller_grade && user.grade === p.seller_grade) score *= 1.05;

                const weightFactor = Math.max(0, safeNumber(p.weight, 100)) / 100;
                score *= weightFactor;

                candidates.push({ product: p, score });
            }

            candidates.sort((a, b) => {
                if (b.score !== a.score) return b.score - a.score;
                const bt = b.product.publish_time ? b.product.publish_time.getTime() : 0;
                const at = a.product.publish_time ? a.product.publish_time.getTime() : 0;
                return bt - at;
            });

            const total = candidates.length;
            const offset = (page - 1) * pageSize;
            const list = candidates.slice(offset, offset + pageSize).map(({ product }) => ({
                id: product.id,
                title: product.title,
                price: product.price,
                condition_level: product.condition_level,
                category_id: product.category_id,
                view_count: product.view_count,
                favorite_count: product.favorite_count,
                images: product.images,
                publish_time: product.publish_time,
                seller_name: product.seller_name,
                seller_avatar: product.seller_avatar,
                seller_reputation: product.seller_reputation,
                category_name: product.category_name,
                weight: product.weight
            }));

            return {
                code: 200,
                message: '获取成功',
                data: {
                    list,
                    total,
                    page,
                    pageSize
                }
            };
        } catch (error) {
            return { code: 500, message: '获取推荐列表失败: ' + error.message };
        }
    }

    async toggleFavorite(userId, productId) {
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();

            const [productRows] = await connection.execute(
                'SELECT id FROM products WHERE id = ?',
                [productId]
            );

            if (productRows.length === 0) {
                return { code: 404, message: '商品不存在' };
            }

            const [existing] = await connection.execute(
                'SELECT id FROM product_favorites WHERE user_id = ? AND product_id = ?',
                [userId, productId]
            );

            if (existing.length > 0) {
                await connection.execute(
                    'DELETE FROM product_favorites WHERE user_id = ? AND product_id = ?',
                    [userId, productId]
                );
                await connection.execute(
                    'UPDATE products SET favorite_count = favorite_count - 1 WHERE id = ?',
                    [productId]
                );
                await connection.commit();
                return { code: 200, message: '取消收藏成功', data: { favorited: false } };
            } else {
                await connection.execute(
                    'INSERT INTO product_favorites (user_id, product_id) VALUES (?, ?)',
                    [userId, productId]
                );
                await connection.execute(
                    'UPDATE products SET favorite_count = favorite_count + 1 WHERE id = ?',
                    [productId]
                );
                await connection.commit();
                return { code: 200, message: '收藏成功', data: { favorited: true } };
            }
        } catch (error) {
            await connection.rollback();
            return { code: 500, message: '操作失败: ' + error.message };
        } finally {
            connection.release();
        }
    }

    async getFavorites(userId, page = 1, pageSize = 20) {
        try {
            const offset = (page - 1) * pageSize;

            const [rows] = await db.execute(
                `SELECT p.id, p.title, p.price, p.condition_level, p.category_id, 
                        p.view_count, p.favorite_count, p.images, p.status,
                        u.username as seller_name, u.avatar as seller_avatar,
                        c.name as category_name,
                        pf.created_at as favorited_at
                 FROM product_favorites pf
                 JOIN products p ON pf.product_id = p.id
                 JOIN users u ON p.seller_id = u.id
                 LEFT JOIN categories c ON p.category_id = c.id
                 WHERE pf.user_id = ?
                 ORDER BY pf.created_at DESC
                 LIMIT ? OFFSET ?`,
                [userId, pageSize, offset]
            );

            const [countRows] = await db.execute(
                'SELECT COUNT(*) as total FROM product_favorites WHERE user_id = ?',
                [userId]
            );

            const products = rows.map(p => ({
                ...p,
                images: p.images ? p.images.split(',') : []
            }));

            return {
                code: 200,
                message: '获取成功',
                data: {
                    list: products,
                    total: countRows[0].total,
                    page,
                    pageSize
                }
            };
        } catch (error) {
            return { code: 500, message: '获取收藏列表失败: ' + error.message };
        }
    }

    async getMyProducts(sellerId, status = null, page = 1, pageSize = 20) {
        try {
            const offset = (page - 1) * pageSize;
            let whereClause = 'p.seller_id = ?';
            const values = [sellerId];

            if (status) {
                whereClause += ' AND p.status = ?';
                values.push(status);
            }

            const [rows] = await db.execute(
                `SELECT p.*, c.name as category_name
                 FROM products p
                 LEFT JOIN categories c ON p.category_id = c.id
                 WHERE ${whereClause}
                 ORDER BY p.created_at DESC
                 LIMIT ? OFFSET ?`,
                [...values, pageSize, offset]
            );

            const [countRows] = await db.execute(
                `SELECT COUNT(*) as total FROM products p WHERE ${whereClause}`,
                values
            );

            const products = rows.map(p => ({
                ...p,
                tags: p.tags ? p.tags.split(',').map(Number) : [],
                images: p.images ? p.images.split(',') : []
            }));

            return {
                code: 200,
                message: '获取成功',
                data: {
                    list: products,
                    total: countRows[0].total,
                    page,
                    pageSize
                }
            };
        } catch (error) {
            return { code: 500, message: '获取商品列表失败: ' + error.message };
        }
    }

    async delete(productId, sellerId) {
        try {
            const [productRows] = await db.execute(
                'SELECT seller_id FROM products WHERE id = ?',
                [productId]
            );

            if (productRows.length === 0) {
                return { code: 404, message: '商品不存在' };
            }

            if (productRows[0].seller_id !== sellerId) {
                return { code: 403, message: '无权删除此商品' };
            }

            await db.execute('DELETE FROM products WHERE id = ?', [productId]);

            return { code: 200, message: '删除成功' };
        } catch (error) {
            return { code: 500, message: '删除失败: ' + error.message };
        }
    }
}

module.exports = new Product();
