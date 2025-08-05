const express = require('express');
const database = require('../database');
const { commonValidation, handleValidationErrors, sanitizeInput } = require('../utils/validation');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { body } = require('express-validator');

const router = express.Router();

// Resource validation rules
const resourceValidation = {
    create: [
        body('resource_name')
            .isLength({ min: 1, max: 100 })
            .withMessage('Resource name is required (1-100 characters)'),
        body('employee_id')
            .optional()
            .isLength({ max: 50 })
            .withMessage('Employee ID must be less than 50 characters'),
        body('email')
            .optional()
            .isEmail()
            .withMessage('Valid email is required'),
        body('department')
            .optional()
            .isLength({ max: 100 })
            .withMessage('Department must be less than 100 characters'),
        body('skill_set')
            .optional()
            .isLength({ max: 500 })
            .withMessage('Skill set must be less than 500 characters')
    ],
    update: [
        body('resource_name')
            .optional()
            .isLength({ min: 1, max: 100 })
            .withMessage('Resource name must be 1-100 characters'),
        body('employee_id')
            .optional()
            .isLength({ max: 50 })
            .withMessage('Employee ID must be less than 50 characters'),
        body('email')
            .optional()
            .isEmail()
            .withMessage('Valid email is required'),
        body('department')
            .optional()
            .isLength({ max: 100 })
            .withMessage('Department must be less than 100 characters'),
        body('skill_set')
            .optional()
            .isLength({ max: 500 })
            .withMessage('Skill set must be less than 500 characters')
    ]
};

// Get all resources with filtering and pagination
router.get('/',
    authenticateToken,
    async (req, res) => {
        try {
            const { page = 1, limit = 10, search, department, active = 'true' } = req.query;
            const offset = (page - 1) * limit;

            let whereClause = [];
            let params = [];

            if (search) {
                whereClause.push('(resource_name LIKE ? OR employee_id LIKE ? OR email LIKE ?)');
                params.push(`%${search}%`, `%${search}%`, `%${search}%`);
            }

            if (department) {
                whereClause.push('department = ?');
                params.push(department);
            }

            if (active !== 'all') {
                whereClause.push('is_active = ?');
                params.push(active === 'true' ? 1 : 0);
            }

            const whereStatement = whereClause.length > 0 ? `WHERE ${whereClause.join(' AND ')}` : '';

            // Get total count
            const countQuery = `SELECT COUNT(*) as total FROM resources ${whereStatement}`;
            const { total } = await database.get(countQuery, params);

            // Get resources
            const query = `
                SELECT * FROM resources 
                ${whereStatement}
                ORDER BY resource_name ASC
                LIMIT ? OFFSET ?
            `;
            const resources = await database.all(query, [...params, limit, offset]);

            res.json({
                success: true,
                data: {
                    data: resources,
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
            console.error('Get resources error:', error);
            res.status(500).json({
                success: false,
                message: 'Error fetching resources'
            });
        }
    }
);

// Get single resource by ID
router.get('/:id',
    authenticateToken,
    commonValidation.id,
    handleValidationErrors,
    async (req, res) => {
        try {
            const resourceId = req.params.id;

            const resource = await database.get(
                'SELECT * FROM resources WHERE id = ?',
                [resourceId]
            );

            if (!resource) {
                return res.status(404).json({
                    success: false,
                    message: 'Resource not found'
                });
            }

            res.json({
                success: true,
                data: resource
            });

        } catch (error) {
            console.error('Get resource error:', error);
            res.status(500).json({
                success: false,
                message: 'Error fetching resource'
            });
        }
    }
);

// Create new resource (Admin only)
router.post('/',
    authenticateToken,
    requireRole('admin'),
    resourceValidation.create,
    handleValidationErrors,
    async (req, res) => {
        try {
            const resourceData = sanitizeInput(req.body);
            const { resource_name, employee_id, email, department, skill_set } = resourceData;

            // Check if resource already exists
            if (employee_id) {
                const existingResource = await database.get(
                    'SELECT id FROM resources WHERE employee_id = ?',
                    [employee_id]
                );

                if (existingResource) {
                    return res.status(409).json({
                        success: false,
                        message: 'Resource with this employee ID already exists'
                    });
                }
            }

            // Create resource
            const result = await database.run(
                `INSERT INTO resources (resource_name, employee_id, email, department, skill_set)
                 VALUES (?, ?, ?, ?, ?)`,
                [resource_name, employee_id || null, email || null, department || null, skill_set || null]
            );

            res.status(201).json({
                success: true,
                message: 'Resource created successfully',
                data: {
                    id: result.id,
                    resource_name,
                    employee_id,
                    email,
                    department,
                    skill_set
                }
            });

        } catch (error) {
            console.error('Create resource error:', error);
            res.status(500).json({
                success: false,
                message: 'Error creating resource'
            });
        }
    }
);

// Update resource (Admin only)
router.put('/:id',
    authenticateToken,
    requireRole('admin'),
    commonValidation.id,
    resourceValidation.update,
    handleValidationErrors,
    async (req, res) => {
        try {
            const resourceId = req.params.id;
            const updates = sanitizeInput(req.body);

            // Check if resource exists
            const resource = await database.get(
                'SELECT * FROM resources WHERE id = ?',
                [resourceId]
            );

            if (!resource) {
                return res.status(404).json({
                    success: false,
                    message: 'Resource not found'
                });
            }

            // Build update query
            const updateFields = [];
            const updateValues = [];

            Object.keys(updates).forEach(key => {
                if (['resource_name', 'employee_id', 'email', 'department', 'skill_set'].includes(key)) {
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
            updateValues.push(resourceId);

            await database.run(
                `UPDATE resources SET ${updateFields.join(', ')} WHERE id = ?`,
                updateValues
            );

            res.json({
                success: true,
                message: 'Resource updated successfully'
            });

        } catch (error) {
            console.error('Update resource error:', error);
            res.status(500).json({
                success: false,
                message: 'Error updating resource'
            });
        }
    }
);

// Delete resource (Admin only)
router.delete('/:id',
    authenticateToken,
    requireRole('admin'),
    commonValidation.id,
    handleValidationErrors,
    async (req, res) => {
        try {
            const resourceId = req.params.id;

            // Check if resource exists
            const resource = await database.get(
                'SELECT * FROM resources WHERE id = ?',
                [resourceId]
            );

            if (!resource) {
                return res.status(404).json({
                    success: false,
                    message: 'Resource not found'
                });
            }

            // Check if resource is used in any SOWs
            const sowsUsingResource = await database.get(
                'SELECT COUNT(*) as count FROM sows WHERE resource_id = ?',
                [resourceId]
            );

            if (sowsUsingResource.count > 0) {
                // Soft delete - just mark as inactive
                await database.run(
                    'UPDATE resources SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                    [resourceId]
                );
            } else {
                // Hard delete if not used
                await database.run(
                    'DELETE FROM resources WHERE id = ?',
                    [resourceId]
                );
            }

            res.json({
                success: true,
                message: 'Resource deleted successfully'
            });

        } catch (error) {
            console.error('Delete resource error:', error);
            res.status(500).json({
                success: false,
                message: 'Error deleting resource'
            });
        }
    }
);

module.exports = router; 