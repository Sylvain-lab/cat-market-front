const db = require('../config/db');
const bcrypt = require('bcryptjs');

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@(emails\.bjut\.edu\.cn|bjut\.edu\.cn)$/;

class User {
    async validateEmail(email) {
        return EMAIL_REGEX.test(email);
    }

    async hashPassword(password) {
        const salt = await bcrypt.genSalt(10);
        return await bcrypt.hash(password, salt);
    }

    async verifyPassword(password, hashedPassword) {
        return await bcrypt.compare(password, hashedPassword);
    }

    async create(username, password, email, major = null, grade = null, gender = null, interestTags = null) {
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();

            const [existingUser] = await connection.execute(
                'SELECT id FROM users WHERE username = ? OR email = ?',
                [username, email]
            );
            if (existingUser.length > 0) {
                return { code: 400, message: '用户名或邮箱已存在' };
            }

            if (!await this.validateEmail(email)) {
                return { code: 400, message: '邮箱格式不正确，请使用@emails.bjut.edu.cn或@bjut.edu.cn邮箱' };
            }

            const hashedPassword = await this.hashPassword(password);
            const interestTagsStr = interestTags ? interestTags.join(',') : null;

            const [result] = await connection.execute(
                `INSERT INTO users (username, password, email, major, grade, gender, interest_tags) 
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [username, hashedPassword, email, major, grade, gender, interestTagsStr]
            );

            const userId = result.insertId;

            const [products] = await connection.execute(
                'SELECT id, base_weight FROM products WHERE status = 1'
            );

            if (products.length > 0) {
                const weightValues = products.map(p => [userId, p.id, p.base_weight]);
                await connection.query(
                    'INSERT INTO user_recommend_weights (user_id, product_id, weight) VALUES ?',
                    [weightValues]
                );
            }

            await connection.commit();

            return {
                code: 200,
                message: '注册成功',
                data: { userId, username, email }
            };
        } catch (error) {
            await connection.rollback();
            return { code: 500, message: '注册失败: ' + error.message };
        } finally {
            connection.release();
        }
    }

    async login(username, password) {
        try {
            const [rows] = await db.execute(
                'SELECT * FROM users WHERE username = ?',
                [username]
            );
            if (rows.length === 0) {
                return { code: 401, message: '用户名不存在' };
            }

            const user = rows[0];
            const isMatch = await this.verifyPassword(password, user.password);

            if (!isMatch) {
                return { code: 401, message: '密码错误' };
            }

            await db.execute(
                'UPDATE users SET last_login = NOW() WHERE id = ?',
                [user.id]
            );

            const userData = {
                id: user.id,
                username: user.username,
                email: user.email,
                major: user.major,
                grade: user.grade,
                gender: user.gender,
                interest_tags: user.interest_tags,
                avatar: user.avatar,
                reputation: user.reputation,
                follower_count: user.follower_count,
                is_admin: user.is_admin
            };

            return {
                code: 200,
                message: '登录成功',
                data: userData
            };
        } catch (error) {
            return { code: 500, message: '登录失败: ' + error.message };
        }
    }

    async getById(userId) {
        try {
            const [rows] = await db.execute(
                `SELECT u.*, 
                        (SELECT COUNT(*) FROM products WHERE seller_id = u.id AND status = 1) as selling_count,
                        (SELECT COUNT(*) FROM products WHERE seller_id = u.id AND status = 2) as sold_count
                 FROM users u WHERE u.id = ?`,
                [userId]
            );
            if (rows.length === 0) {
                return { code: 404, message: '用户不存在' };
            }

            const user = rows[0];
            return {
                code: 200,
                message: '获取成功',
                data: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    major: user.major,
                    grade: user.grade,
                    gender: user.gender,
                    interest_tags: user.interest_tags,
                    avatar: user.avatar,
                    reputation: user.reputation,
                    follower_count: user.follower_count,
                    selling_count: user.selling_count,
                    sold_count: user.sold_count,
                    created_at: user.created_at,
                    is_admin: user.is_admin
                }
            };
        } catch (error) {
            return { code: 500, message: '获取用户信息失败: ' + error.message };
        }
    }

    async update(userId, updateData) {
        try {
            const allowedFields = ['major', 'grade', 'gender', 'interest_tags', 'avatar'];
            const updates = [];
            const values = [];

            for (const [key, value] of Object.entries(updateData)) {
                if (allowedFields.includes(key)) {
                    updates.push(`${key} = ?`);
                    values.push(key === 'interest_tags' && Array.isArray(value) ? value.join(',') : value);
                }
            }

            if (updates.length === 0) {
                return { code: 400, message: '没有可更新的字段' };
            }

            values.push(userId);
            await db.execute(
                `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
                values
            );

            return { code: 200, message: '更新成功' };
        } catch (error) {
            return { code: 500, message: '更新失败: ' + error.message };
        }
    }

    async follow(followerId, followingId) {
        if (followerId === followingId) {
            return { code: 400, message: '不能关注自己' };
        }

        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();

            const [existing] = await connection.execute(
                'SELECT id FROM user_follows WHERE follower_id = ? AND following_id = ?',
                [followerId, followingId]
            );

            if (existing.length > 0) {
                await connection.execute(
                    'DELETE FROM user_follows WHERE follower_id = ? AND following_id = ?',
                    [followerId, followingId]
                );
                await connection.execute(
                    'UPDATE users SET follower_count = follower_count - 1 WHERE id = ?',
                    [followingId]
                );
                await connection.commit();
                return { code: 200, message: '取消关注成功', data: { followed: false } };
            } else {
                await connection.execute(
                    'INSERT INTO user_follows (follower_id, following_id) VALUES (?, ?)',
                    [followerId, followingId]
                );
                await connection.execute(
                    'UPDATE users SET follower_count = follower_count + 1 WHERE id = ?',
                    [followingId]
                );
                await connection.commit();
                return { code: 200, message: '关注成功', data: { followed: true } };
            }
        } catch (error) {
            await connection.rollback();
            return { code: 500, message: '操作失败: ' + error.message };
        } finally {
            connection.release();
        }
    }

    async getFollowers(userId, page = 1, pageSize = 20) {
        try {
            const offset = (page - 1) * pageSize;
            const [rows] = await db.execute(
                `SELECT u.id, u.username, u.avatar, u.reputation 
                 FROM user_follows uf 
                 JOIN users u ON uf.follower_id = u.id 
                 WHERE uf.following_id = ? 
                 ORDER BY uf.created_at DESC 
                 LIMIT ? OFFSET ?`,
                [userId, pageSize, offset]
            );

            const [countRows] = await db.execute(
                'SELECT COUNT(*) as total FROM user_follows WHERE following_id = ?',
                [userId]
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
            return { code: 500, message: '获取粉丝列表失败: ' + error.message };
        }
    }

    async getFollowing(userId, page = 1, pageSize = 20) {
        try {
            const offset = (page - 1) * pageSize;
            const [rows] = await db.execute(
                `SELECT u.id, u.username, u.avatar, u.reputation 
                 FROM user_follows uf 
                 JOIN users u ON uf.following_id = u.id 
                 WHERE uf.follower_id = ? 
                 ORDER BY uf.created_at DESC 
                 LIMIT ? OFFSET ?`,
                [userId, pageSize, offset]
            );

            const [countRows] = await db.execute(
                'SELECT COUNT(*) as total FROM user_follows WHERE follower_id = ?',
                [userId]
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
            return { code: 500, message: '获取关注列表失败: ' + error.message };
        }
    }

    async updateReputation(userId, delta) {
        try {
            await db.execute(
                'UPDATE users SET reputation = GREATEST(0, reputation + ?) WHERE id = ?',
                [delta, userId]
            );
            return { code: 200, message: '信誉度更新成功' };
        } catch (error) {
            return { code: 500, message: '更新信誉度失败: ' + error.message };
        }
    }

    async checkFollowStatus(followerId, followingId) {
        try {
            const [rows] = await db.execute(
                'SELECT id FROM user_follows WHERE follower_id = ? AND following_id = ?',
                [followerId, followingId]
            );
            return rows.length > 0;
        } catch (error) {
            return false;
        }
    }

    async delete(userId) {
        try {
            await db.execute('DELETE FROM users WHERE id = ?', [userId]);
            return { code: 200, message: '删除成功' };
        } catch (error) {
            return { code: 500, message: '删除用户失败: ' + error.message };
        }
    }
}

module.exports = new User();
