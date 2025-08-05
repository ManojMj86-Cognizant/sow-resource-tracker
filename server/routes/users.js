const express = require('express');
const bcrypt = require('bcryptjs');
const database = require('../database');
const { userValidation, commonValidation, handleValidationErrors, sanitizeInput } = require('../utils/validation');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// Get all users with filtering and pagination (Admin only)
router.get('/',
    authenticateToken,
    requireRole('admin'),
    async (req, res) => {
        try {
            const { page = 1, limit = 10, search, role, active = 'true' } = req.query;
            const offset = (page - 1) * limit;

            let whereClause = [];
            let params = [];

            if (search) {
                whereClause.push('(username LIKE ? OR email LIKE ? OR first_name LIKE ? OR last_name LIKE ?)');
                params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
            }

            if (role && role !== 'all') {
                whereClause.push('role = ?');
                params.push(role);
            }

            if (active !== 'all') {
                whereClause.push('is_active = ?');
                params.push(active === 'true' ? 1 : 0);
            }

            const whereStatement = whereClause.length > 0 ? `WHERE ${whereClause.join(' AND ')}` : '';

            // Get total count
            const countQuery = `SELECT COUNT(*) as total FROM users ${whereStatement}`;
            const { total } = await database.get(countQuery, params);

            // Get users (exclude password hash)
            const query = `
                SELECT id, username, email, role, first_name, last_name, department, is_active, created_at, updated_at
                FROM users 
                ${whereStatement}
                ORDER BY created_at DESC
                LIMIT ? OFFSET ?
            `;
            const users = await database.all(query, [...params, limit, offset]);

            res.json({
                success: true,
                data: {
                    data: users,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total,
                        pages: Math.ceil(total / limit),
                        totalPages: Math.ceil(total / limit)
                    }
                }
            });

        } catch (error) {
            console.error('Get users error:', error);
            res.status(500).json({
                success: false,
                message: 'Error fetching users'
            });
        }
    }
);

// Get single user by ID (Admin only)
router.get('/:id',
    authenticateToken,
    requireRole('admin'),
    commonValidation.id,
    handleValidationErrors,
    async (req, res) => {
        try {
            const userId = req.params.id;

            const user = await database.get(
                'SELECT id, username, email, role, first_name, last_name, department, is_active, created_at, updated_at FROM users WHERE id = ?',
                [userId]
            );

            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }

            res.json({
                success: true,
                data: user
            });

        } catch (error) {
            console.error('Get user error:', error);
            res.status(500).json({
                success: false,
                message: 'Error fetching user'
            });
        }
    }
);

// Create new user (Admin only) - moved from auth.js
router.post('/',
    authenticateToken,
    requireRole('admin'),
    userValidation.register,
    handleValidationErrors,
    async (req, res) => {
        try {
            const userData = sanitizeInput(req.body);
            const { username, email, password, first_name, last_name, role, department } = userData;

            // Check if user already exists
            const existingUser = await database.get(
                'SELECT id FROM users WHERE username = ? OR email = ?',
                [username, email]
            );

            if (existingUser) {
                return res.status(409).json({
                    success: false,
                    message: 'Username or email already exists'
                });
            }

            // Hash password
            const saltRounds = 10;
            const password_hash = await bcrypt.hash(password, saltRounds);

            // Create user
            const result = await database.run(
                `INSERT INTO users (username, email, password_hash, role, first_name, last_name, department)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [username, email, password_hash, role, first_name, last_name, department || null]
            );

            // Add audit trail
            await database.addAuditTrail(
                'users',
                result.id,
                'create',
                null,
                { username, email, role, first_name, last_name, department },
                req.user.id,
                req.ip,
                req.get('User-Agent')
            );

            res.status(201).json({
                success: true,
                message: 'User created successfully',
                data: {
                    id: result.id,
                    username,
                    email,
                    role,
                    first_name,
                    last_name,
                    department
                }
            });

        } catch (error) {
            console.error('Create user error:', error);
            res.status(500).json({
                success: false,
                message: 'Error creating user'
            });
        }
    }
);

// Update user (Admin only)
router.put('/:id',
    authenticateToken,
    requireRole('admin'),
    commonValidation.id,
    handleValidationErrors,
    async (req, res) => {
        try {
            const userId = req.params.id;
            const updates = sanitizeInput(req.body);

            // Check if user exists
            const user = await database.get(
                'SELECT * FROM users WHERE id = ?',
                [userId]
            );

            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }

            // Don't allow updating password through this route
            delete updates.password;
            delete updates.password_hash;

            // Build update query
            const updateFields = [];
            const updateValues = [];

            Object.keys(updates).forEach(key => {
                if (['username', 'email', 'role', 'first_name', 'last_name', 'department', 'is_active'].includes(key)) {
                    updateFields.push(`${key} = ?`);
                    updateValues.push(updates[key]);
                }
            });

            if (updateFields.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'No valid fields to update'
                });
            }

            updateFields.push('updated_at = CURRENT_TIMESTAMP');
            updateValues.push(userId);

            // Check for username/email conflicts
            if (updates.username || updates.email) {
                const conflictQuery = updates.username && updates.email 
                    ? 'SELECT id FROM users WHERE (username = ? OR email = ?) AND id != ?'
                    : updates.username 
                    ? 'SELECT id FROM users WHERE username = ? AND id != ?'
                    : 'SELECT id FROM users WHERE email = ? AND id != ?';
                
                const conflictParams = updates.username && updates.email 
                    ? [updates.username, updates.email, userId]
                    : [updates.username || updates.email, userId];

                const conflict = await database.get(conflictQuery, conflictParams);
                if (conflict) {
                    return res.status(409).json({
                        success: false,
                        message: 'Username or email already exists'
                    });
                }
            }

            await database.run(
                `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
                updateValues
            );

            // Add audit trail
            await database.addAuditTrail(
                'users',
                userId,
                'update',
                user,
                updates,
                req.user.id,
                req.ip,
                req.get('User-Agent')
            );

            res.json({
                success: true,
                message: 'User updated successfully'
            });

        } catch (error) {
            console.error('Update user error:', error);
            res.status(500).json({
                success: false,
                message: 'Error updating user'
            });
        }
    }
);

// Reset user password (Admin only)
router.put('/:id/reset-password',
    authenticateToken,
    requireRole('admin'),
    commonValidation.id,
    handleValidationErrors,
    async (req, res) => {
        try {
            const userId = req.params.id;
            const { new_password } = sanitizeInput(req.body);

            if (!new_password) {
                return res.status(400).json({
                    success: false,
                    message: 'New password is required'
                });
            }

            // Validate password strength
            if (new_password.length < 6 || !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(new_password)) {
                return res.status(400).json({
                    success: false,
                    message: 'Password must be at least 6 characters and contain at least one lowercase letter, one uppercase letter, and one number'
                });
            }

            // Check if user exists
            const user = await database.get(
                'SELECT * FROM users WHERE id = ?',
                [userId]
            );

            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }

            // Hash new password
            const saltRounds = 10;
            const new_password_hash = await bcrypt.hash(new_password, saltRounds);

            // Update password
            await database.run(
                'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                [new_password_hash, userId]
            );

            // Revoke all existing sessions for this user
            await database.run(
                'UPDATE sessions SET is_revoked = 1 WHERE user_id = ?',
                [userId]
            );

            // Add audit trail
            await database.addAuditTrail(
                'users',
                userId,
                'update',
                null,
                { password_reset: true },
                req.user.id,
                req.ip,
                req.get('User-Agent')
            );

            res.json({
                success: true,
                message: 'Password reset successfully. User will need to login again.'
            });

        } catch (error) {
            console.error('Reset password error:', error);
            res.status(500).json({
                success: false,
                message: 'Error resetting password'
            });
        }
    }
);

// Deactivate user (Admin only) - Soft delete
router.delete('/:id',
    authenticateToken,
    requireRole('admin'),
    commonValidation.id,
    handleValidationErrors,
    async (req, res) => {
        try {
            const userId = req.params.id;

            // Check if user exists
            const user = await database.get(
                'SELECT * FROM users WHERE id = ?',
                [userId]
            );

            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }

            // Don't allow deactivating the last admin
            if (user.role === 'admin') {
                const adminCount = await database.get(
                    'SELECT COUNT(*) as count FROM users WHERE role = ? AND is_active = 1',
                    ['admin']
                );

                if (adminCount.count <= 1) {
                    return res.status(400).json({
                        success: false,
                        message: 'Cannot deactivate the last admin user'
                    });
                }
            }

            // Soft delete - mark as inactive
            await database.run(
                'UPDATE users SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                [userId]
            );

            // Revoke all sessions for this user
            await database.run(
                'UPDATE sessions SET is_revoked = 1 WHERE user_id = ?',
                [userId]
            );

            // Add audit trail
            await database.addAuditTrail(
                'users',
                userId,
                'deactivate',
                user,
                { is_active: false },
                req.user.id,
                req.ip,
                req.get('User-Agent')
            );

            res.json({
                success: true,
                message: 'User deactivated successfully'
            });

        } catch (error) {
            console.error('Deactivate user error:', error);
            res.status(500).json({
                success: false,
                message: 'Error deactivating user'
            });
        }
    }
);

// Get user statistics (Admin only)
router.get('/stats/summary',
    authenticateToken,
    requireRole('admin'),
    async (req, res) => {
        try {
            // Get total users by role
            const roleStats = await database.all(
                'SELECT role, COUNT(*) as count FROM users WHERE is_active = 1 GROUP BY role'
            );

            // Get total active vs inactive
            const statusStats = await database.all(
                'SELECT is_active, COUNT(*) as count FROM users GROUP BY is_active'
            );

            // Get recent registrations (last 30 days)
            const recentRegistrations = await database.get(
                "SELECT COUNT(*) as count FROM users WHERE created_at > date('now', '-30 days')"
            );

            res.json({
                success: true,
                data: {
                    by_role: roleStats,
                    by_status: statusStats,
                    recent_registrations: recentRegistrations.count
                }
            });

        } catch (error) {
            console.error('Get user stats error:', error);
            res.status(500).json({
                success: false,
                message: 'Error fetching user statistics'
            });
        }
    }
);

module.exports = router; 