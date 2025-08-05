const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const database = require('../database');
const { userValidation, handleValidationErrors, sanitizeInput } = require('../utils/validation');
const { authenticateToken, requireRole, hashToken } = require('../middleware/auth');

const router = express.Router();

// User registration (Admin only)
router.post('/register', 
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
            console.error('Registration error:', error);
            res.status(500).json({
                success: false,
                message: 'Error creating user'
            });
        }
    }
);

// User login
router.post('/login',
    userValidation.login,
    handleValidationErrors,
    async (req, res) => {
        try {
            const { username, password } = sanitizeInput(req.body);

            // Find user
            const user = await database.get(
                'SELECT * FROM users WHERE username = ? AND is_active = 1',
                [username]
            );

            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: 'Invalid credentials'
                });
            }

            // Verify password
            const isValidPassword = await bcrypt.compare(password, user.password_hash);
            if (!isValidPassword) {
                return res.status(401).json({
                    success: false,
                    message: 'Invalid credentials'
                });
            }

            // Generate JWT token
            const token = jwt.sign(
                { 
                    userId: user.id,
                    username: user.username,
                    role: user.role
                },
                process.env.JWT_SECRET,
                { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
            );

            // Store session
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

            await database.run(
                'INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
                [user.id, hashToken(token), expiresAt.toISOString()]
            );

            // Add audit trail
            await database.addAuditTrail(
                'users',
                user.id,
                'login',
                null,
                { login_time: new Date().toISOString() },
                user.id,
                req.ip,
                req.get('User-Agent')
            );

            // Return user data (without password)
            const { password_hash, ...userData } = user;

            res.json({
                success: true,
                message: 'Login successful',
                data: {
                    user: userData,
                    token
                }
            });

        } catch (error) {
            console.error('Login error:', error);
            res.status(500).json({
                success: false,
                message: 'Error during login'
            });
        }
    }
);

// User logout
router.post('/logout',
    authenticateToken,
    async (req, res) => {
        try {
            // Revoke the current session
            await database.run(
                'UPDATE sessions SET is_revoked = 1 WHERE token_hash = ?',
                [hashToken(req.token)]
            );

            // Add audit trail
            await database.addAuditTrail(
                'users',
                req.user.id,
                'logout',
                null,
                { logout_time: new Date().toISOString() },
                req.user.id,
                req.ip,
                req.get('User-Agent')
            );

            res.json({
                success: true,
                message: 'Logout successful'
            });

        } catch (error) {
            console.error('Logout error:', error);
            res.status(500).json({
                success: false,
                message: 'Error during logout'
            });
        }
    }
);

// Get current user profile
router.get('/profile',
    authenticateToken,
    async (req, res) => {
        try {
            const user = await database.get(
                'SELECT id, username, email, role, first_name, last_name, department, created_at FROM users WHERE id = ?',
                [req.user.id]
            );

            res.json({
                success: true,
                data: user
            });

        } catch (error) {
            console.error('Profile error:', error);
            res.status(500).json({
                success: false,
                message: 'Error fetching profile'
            });
        }
    }
);

// Update user profile
router.put('/profile',
    authenticateToken,
    [
        // Only allow updating certain fields
        userValidation.register[2], // first_name validation
        userValidation.register[3], // last_name validation
        userValidation.register[6]  // department validation
    ],
    handleValidationErrors,
    async (req, res) => {
        try {
            const { first_name, last_name, department } = sanitizeInput(req.body);
            const userId = req.user.id;

            // Get current user data for audit trail
            const currentUser = await database.get(
                'SELECT first_name, last_name, department FROM users WHERE id = ?',
                [userId]
            );

            // Update user
            await database.run(
                'UPDATE users SET first_name = ?, last_name = ?, department = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                [first_name, last_name, department, userId]
            );

            // Add audit trail
            await database.addAuditTrail(
                'users',
                userId,
                'update',
                currentUser,
                { first_name, last_name, department },
                userId,
                req.ip,
                req.get('User-Agent')
            );

            res.json({
                success: true,
                message: 'Profile updated successfully'
            });

        } catch (error) {
            console.error('Profile update error:', error);
            res.status(500).json({
                success: false,
                message: 'Error updating profile'
            });
        }
    }
);

// Change password
router.put('/change-password',
    authenticateToken,
    [
        userValidation.register[1] // password validation
    ],
    handleValidationErrors,
    async (req, res) => {
        try {
            const { current_password, new_password } = sanitizeInput(req.body);
            const userId = req.user.id;

            // Get current user
            const user = await database.get(
                'SELECT password_hash FROM users WHERE id = ?',
                [userId]
            );

            // Verify current password
            const isValidPassword = await bcrypt.compare(current_password, user.password_hash);
            if (!isValidPassword) {
                return res.status(400).json({
                    success: false,
                    message: 'Current password is incorrect'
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
                { password_changed: true },
                userId,
                req.ip,
                req.get('User-Agent')
            );

            res.json({
                success: true,
                message: 'Password changed successfully. Please login again.'
            });

        } catch (error) {
            console.error('Password change error:', error);
            res.status(500).json({
                success: false,
                message: 'Error changing password'
            });
        }
    }
);

// Validate token (for frontend to check if token is still valid)
router.get('/validate',
    authenticateToken,
    (req, res) => {
        res.json({
            success: true,
            data: {
                user: req.user,
                valid: true
            }
        });
    }
);

module.exports = router; 