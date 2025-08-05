const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const database = require('../database');
const { sowValidation, commonValidation, handleValidationErrors, sanitizeInput, fileValidation } = require('../utils/validation');
const { authenticateToken, requireRole, requireSOWAccess } = require('../middleware/auth');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadPath = './uploads/sow-documents';
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, `sow-${uniqueSuffix}${path.extname(file.originalname)}`);
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Get all SOWs with filtering and pagination
router.get('/',
    authenticateToken,
    commonValidation.pagination,
    handleValidationErrors,
    async (req, res) => {
        try {
            const { page = 1, limit = 10, sort = 'created_at', order = 'desc', status, priority, agency_id } = req.query;
            const userId = req.user.id;
            const userRole = req.user.role;

            // Build WHERE clause based on user role and filters
            let whereClause = '1=1';
            let params = [];

            // Role-based access control
            if (userRole === 'consultant') {
                whereClause += ' AND s.created_by = ?';
                params.push(userId);
            }
            // Line managers and admins can see all SOWs

            // Apply filters
            if (status) {
                whereClause += ' AND s.status = ?';
                params.push(status);
            }
            if (priority) {
                whereClause += ' AND s.priority = ?';
                params.push(priority);
            }
            if (agency_id) {
                whereClause += ' AND s.agency_id = ?';
                params.push(agency_id);
            }

            // Build query
            const offset = (page - 1) * limit;
            const query = `
                SELECT 
                    s.*,
                    r.resource_name,
                    r.employee_id,
                    a.name as agency_name,
                    a.contact_email as agency_email,
                    u.first_name || ' ' || u.last_name as created_by_name,
                    ua.first_name || ' ' || ua.last_name as approved_by_name
                FROM sows s
                LEFT JOIN resources r ON s.resource_id = r.id
                LEFT JOIN agencies a ON s.agency_id = a.id
                LEFT JOIN users u ON s.created_by = u.id
                LEFT JOIN users ua ON s.approved_by = ua.id
                WHERE ${whereClause}
                ORDER BY s.${sort} ${order.toUpperCase()}
                LIMIT ? OFFSET ?
            `;

            const countQuery = `
                SELECT COUNT(*) as total
                FROM sows s
                WHERE ${whereClause}
            `;

            // Execute queries
            const [sows, countResult] = await Promise.all([
                database.all(query, [...params, limit, offset]),
                database.get(countQuery, params)
            ]);

            const total = countResult.total;
            const totalPages = Math.ceil(total / limit);

            res.json({
                success: true,
                data: {
                    sows,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total,
                        totalPages,
                        hasNext: page < totalPages,
                        hasPrev: page > 1
                    }
                }
            });

        } catch (error) {
            console.error('Get SOWs error:', error);
            res.status(500).json({
                success: false,
                message: 'Error fetching SOWs'
            });
        }
    }
);

// Get single SOW by ID
router.get('/:id',
    authenticateToken,
    commonValidation.id,
    handleValidationErrors,
    requireSOWAccess,
    async (req, res) => {
        try {
            const sowId = req.params.id;

            const query = `
                SELECT 
                    s.*,
                    r.resource_name,
                    r.employee_id,
                    r.email as resource_email,
                    r.department as resource_department,
                    r.skill_set,
                    a.name as agency_name,
                    a.contact_email as agency_email,
                    a.contact_person,
                    a.phone as agency_phone,
                    u.first_name || ' ' || u.last_name as created_by_name,
                    ua.first_name || ' ' || ua.last_name as approved_by_name
                FROM sows s
                LEFT JOIN resources r ON s.resource_id = r.id
                LEFT JOIN agencies a ON s.agency_id = a.id
                LEFT JOIN users u ON s.created_by = u.id
                LEFT JOIN users ua ON s.approved_by = ua.id
                WHERE s.id = ?
            `;

            const sow = await database.get(query, [sowId]);

            if (!sow) {
                return res.status(404).json({
                    success: false,
                    message: 'SOW not found'
                });
            }

            // Get attached documents
            const documents = await database.all(
                'SELECT id, filename, original_filename, file_size, mime_type, created_at FROM sow_documents WHERE sow_id = ?',
                [sowId]
            );

            res.json({
                success: true,
                data: {
                    ...sow,
                    documents
                }
            });

        } catch (error) {
            console.error('Get SOW error:', error);
            res.status(500).json({
                success: false,
                message: 'Error fetching SOW'
            });
        }
    }
);

// Create new SOW
router.post('/',
    authenticateToken,
    requireRole('consultant', 'admin'),
    sowValidation.create,
    handleValidationErrors,
    async (req, res) => {
        try {
            const sowData = sanitizeInput(req.body);
            const { resource_id, agency_id, title, description, start_date, end_date, estimated_cost, priority, notes } = sowData;
            const userId = req.user.id;

            // Generate SOW number
            const sowNumber = `SOW-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

            // Create SOW
            const result = await database.run(
                `INSERT INTO sows (resource_id, agency_id, created_by, sow_number, title, description, start_date, end_date, estimated_cost, priority, notes, status, submitted_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', CURRENT_TIMESTAMP)`,
                [resource_id, agency_id, userId, sowNumber, title, description, start_date, end_date, estimated_cost, priority || 'medium', notes]
            );

            // Add audit trail
            await database.addAuditTrail(
                'sows',
                result.id,
                'create',
                null,
                sowData,
                userId,
                req.ip,
                req.get('User-Agent')
            );

            res.status(201).json({
                success: true,
                message: 'SOW created successfully',
                data: {
                    id: result.id,
                    sow_number: sowNumber,
                    status: 'submitted'
                }
            });

        } catch (error) {
            console.error('Create SOW error:', error);
            res.status(500).json({
                success: false,
                message: 'Error creating SOW'
            });
        }
    }
);

// Update SOW
router.put('/:id',
    authenticateToken,
    requireSOWAccess,
    sowValidation.update,
    handleValidationErrors,
    async (req, res) => {
        try {
            const sowId = req.params.id;
            const updates = sanitizeInput(req.body);
            const userId = req.user.id;

            // Check if SOW can be updated
            if (req.sow.status === 'approved') {
                return res.status(400).json({
                    success: false,
                    message: 'Cannot update approved SOW'
                });
            }

            // Only allow consultants to update their own SOWs, unless admin
            if (req.user.role === 'consultant' && req.sow.created_by !== userId) {
                return res.status(403).json({
                    success: false,
                    message: 'You can only update your own SOWs'
                });
            }

            // Build update query
            const fields = [];
            const params = [];
            
            Object.keys(updates).forEach(key => {
                if (['title', 'description', 'start_date', 'end_date', 'estimated_cost', 'priority', 'notes'].includes(key)) {
                    fields.push(`${key} = ?`);
                    params.push(updates[key]);
                }
            });

            if (fields.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'No valid fields to update'
                });
            }

            fields.push('updated_at = CURRENT_TIMESTAMP');
            params.push(sowId);

            await database.run(
                `UPDATE sows SET ${fields.join(', ')} WHERE id = ?`,
                params
            );

            // Add audit trail
            await database.addAuditTrail(
                'sows',
                sowId,
                'update',
                req.sow,
                updates,
                userId,
                req.ip,
                req.get('User-Agent')
            );

            res.json({
                success: true,
                message: 'SOW updated successfully'
            });

        } catch (error) {
            console.error('Update SOW error:', error);
            res.status(500).json({
                success: false,
                message: 'Error updating SOW'
            });
        }
    }
);

// Approve/Reject SOW (Line Manager only)
router.put('/:id/approve',
    authenticateToken,
    requireRole('line_manager', 'admin'),
    commonValidation.id,
    handleValidationErrors,
    async (req, res) => {
        try {
            const sowId = req.params.id;
            const { action, notes } = sanitizeInput(req.body);
            const userId = req.user.id;

            if (!['approve', 'reject'].includes(action)) {
                return res.status(400).json({
                    success: false,
                    message: 'Action must be either "approve" or "reject"'
                });
            }

            // Get SOW details
            const sow = await database.get('SELECT * FROM sows WHERE id = ?', [sowId]);
            if (!sow) {
                return res.status(404).json({
                    success: false,
                    message: 'SOW not found'
                });
            }

            if (sow.status !== 'submitted') {
                return res.status(400).json({
                    success: false,
                    message: 'SOW is not in submitted status'
                });
            }

            const newStatus = action === 'approve' ? 'approved' : 'rejected';
            
            await database.run(
                'UPDATE sows SET status = ?, approved_by = ?, approved_at = CURRENT_TIMESTAMP, notes = ? WHERE id = ?',
                [newStatus, userId, notes, sowId]
            );

            // Add audit trail
            await database.addAuditTrail(
                'sows',
                sowId,
                action,
                { status: sow.status },
                { status: newStatus, approved_by: userId, notes },
                userId,
                req.ip,
                req.get('User-Agent')
            );

            // If approved, trigger email notification (will be implemented in email service)
            if (action === 'approve') {
                // TODO: Send email notification to agency
                console.log(`SOW ${sowId} approved - email notification should be sent`);
            }

            res.json({
                success: true,
                message: `SOW ${action === 'approve' ? 'approved' : 'rejected'} successfully`
            });

        } catch (error) {
            console.error('Approve SOW error:', error);
            res.status(500).json({
                success: false,
                message: 'Error processing SOW approval'
            });
        }
    }
);

// Upload document for SOW
router.post('/:id/documents',
    authenticateToken,
    requireSOWAccess,
    upload.single('document'),
    fileValidation.document,
    async (req, res) => {
        try {
            const sowId = req.params.id;
            const userId = req.user.id;
            const file = req.file;

            // Save document info to database
            const result = await database.run(
                `INSERT INTO sow_documents (sow_id, filename, original_filename, file_path, file_size, mime_type, uploaded_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [sowId, file.filename, file.originalname, file.path, file.size, file.mimetype, userId]
            );

            // Add audit trail
            await database.addAuditTrail(
                'sow_documents',
                result.id,
                'create',
                null,
                { sow_id: sowId, filename: file.originalname },
                userId,
                req.ip,
                req.get('User-Agent')
            );

            res.status(201).json({
                success: true,
                message: 'Document uploaded successfully',
                data: {
                    id: result.id,
                    filename: file.originalname,
                    size: file.size
                }
            });

        } catch (error) {
            console.error('Upload document error:', error);
            res.status(500).json({
                success: false,
                message: 'Error uploading document'
            });
        }
    }
);

// Download document
router.get('/:id/documents/:documentId',
    authenticateToken,
    requireSOWAccess,
    async (req, res) => {
        try {
            const { id: sowId, documentId } = req.params;

            const document = await database.get(
                'SELECT * FROM sow_documents WHERE id = ? AND sow_id = ?',
                [documentId, sowId]
            );

            if (!document) {
                return res.status(404).json({
                    success: false,
                    message: 'Document not found'
                });
            }

            // Check if file exists
            if (!fs.existsSync(document.file_path)) {
                return res.status(404).json({
                    success: false,
                    message: 'File not found on server'
                });
            }

            // Set headers and send file
            res.setHeader('Content-Disposition', `attachment; filename="${document.original_filename}"`);
            res.setHeader('Content-Type', document.mime_type);
            res.sendFile(path.resolve(document.file_path));

        } catch (error) {
            console.error('Download document error:', error);
            res.status(500).json({
                success: false,
                message: 'Error downloading document'
            });
        }
    }
);

// Delete SOW (Admin only)
router.delete('/:id',
    authenticateToken,
    requireRole('admin'),
    commonValidation.id,
    handleValidationErrors,
    async (req, res) => {
        try {
            const sowId = req.params.id;
            const userId = req.user.id;

            // Get SOW data for audit trail
            const sow = await database.get('SELECT * FROM sows WHERE id = ?', [sowId]);
            if (!sow) {
                return res.status(404).json({
                    success: false,
                    message: 'SOW not found'
                });
            }

            // Delete associated documents from filesystem
            const documents = await database.all('SELECT file_path FROM sow_documents WHERE sow_id = ?', [sowId]);
            documents.forEach(doc => {
                if (fs.existsSync(doc.file_path)) {
                    fs.unlinkSync(doc.file_path);
                }
            });

            // Delete SOW (cascade will handle documents table)
            await database.run('DELETE FROM sows WHERE id = ?', [sowId]);

            // Add audit trail
            await database.addAuditTrail(
                'sows',
                sowId,
                'delete',
                sow,
                null,
                userId,
                req.ip,
                req.get('User-Agent')
            );

            res.json({
                success: true,
                message: 'SOW deleted successfully'
            });

        } catch (error) {
            console.error('Delete SOW error:', error);
            res.status(500).json({
                success: false,
                message: 'Error deleting SOW'
            });
        }
    }
);

module.exports = router; 