const express = require('express');
const database = require('../database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get dashboard statistics
router.get('/stats',
    authenticateToken,
    async (req, res) => {
        try {
            const userId = req.user.id;
            const userRole = req.user.role;

            // Build WHERE clause based on user role
            let whereClause = '1=1';
            let params = [];

            if (userRole === 'consultant') {
                whereClause = 'created_by = ?';
                params = [userId];
            }

            // Get basic statistics
            const [
                totalSOWs,
                pendingSOWs,
                approvedSOWs,
                rejectedSOWs,
                expiredSOWs,
                expiringSOWs
            ] = await Promise.all([
                database.get(`SELECT COUNT(*) as count FROM sows WHERE ${whereClause}`, params),
                database.get(`SELECT COUNT(*) as count FROM sows WHERE status = 'submitted' AND ${whereClause}`, params),
                database.get(`SELECT COUNT(*) as count FROM sows WHERE status = 'approved' AND ${whereClause}`, params),
                database.get(`SELECT COUNT(*) as count FROM sows WHERE status = 'rejected' AND ${whereClause}`, params),
                database.get(`SELECT COUNT(*) as count FROM sows WHERE end_date < date('now') AND ${whereClause}`, params),
                database.get(`SELECT COUNT(*) as count FROM sows WHERE end_date BETWEEN date('now') AND date('now', '+30 days') AND status = 'approved' AND ${whereClause}`, params)
            ]);

            // Get SOWs by status
            const statusQuery = `
                SELECT status, COUNT(*) as count
                FROM sows 
                WHERE ${whereClause}
                GROUP BY status
            `;
            const statusBreakdown = await database.all(statusQuery, params);

            // Get SOWs by priority
            const priorityQuery = `
                SELECT priority, COUNT(*) as count
                FROM sows 
                WHERE ${whereClause}
                GROUP BY priority
            `;
            const priorityBreakdown = await database.all(priorityQuery, params);

            // Get recent SOWs
            const recentQuery = `
                SELECT 
                    s.id,
                    s.title,
                    s.status,
                    s.end_date,
                    s.created_at,
                    r.resource_name,
                    a.name as agency_name
                FROM sows s
                LEFT JOIN resources r ON s.resource_id = r.id
                LEFT JOIN agencies a ON s.agency_id = a.id
                WHERE ${whereClause}
                ORDER BY s.created_at DESC
                LIMIT 10
            `;
            const recentSOWs = await database.all(recentQuery, params);

            // Get upcoming expirations
            const expiringQuery = `
                SELECT 
                    s.id,
                    s.title,
                    s.end_date,
                    r.resource_name,
                    a.name as agency_name,
                    a.contact_email as agency_email
                FROM sows s
                LEFT JOIN resources r ON s.resource_id = r.id
                LEFT JOIN agencies a ON s.agency_id = a.id
                WHERE s.end_date BETWEEN date('now') AND date('now', '+60 days')
                AND s.status = 'approved'
                AND ${whereClause}
                ORDER BY s.end_date ASC
            `;
            const upcomingExpirations = await database.all(expiringQuery, params);

            res.json({
                success: true,
                data: {
                    overview: {
                        total: totalSOWs.count,
                        pending: pendingSOWs.count,
                        approved: approvedSOWs.count,
                        rejected: rejectedSOWs.count,
                        expired: expiredSOWs.count,
                        expiring_soon: expiringSOWs.count
                    },
                    breakdowns: {
                        by_status: statusBreakdown,
                        by_priority: priorityBreakdown
                    },
                    recent_sows: recentSOWs,
                    upcoming_expirations: upcomingExpirations
                }
            });

        } catch (error) {
            console.error('Dashboard stats error:', error);
            res.status(500).json({
                success: false,
                message: 'Error fetching dashboard statistics'
            });
        }
    }
);

// Get SOW trends (monthly data)
router.get('/trends',
    authenticateToken,
    async (req, res) => {
        try {
            const userId = req.user.id;
            const userRole = req.user.role;

            let whereClause = '1=1';
            let params = [];

            if (userRole === 'consultant') {
                whereClause = 'created_by = ?';
                params = [userId];
            }

            // Get monthly SOW creation trends for the last 12 months
            const trendsQuery = `
                SELECT 
                    strftime('%Y-%m', created_at) as month,
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved,
                    SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected,
                    SUM(CASE WHEN status = 'submitted' THEN 1 ELSE 0 END) as pending
                FROM sows 
                WHERE created_at >= date('now', '-12 months')
                AND ${whereClause}
                GROUP BY strftime('%Y-%m', created_at)
                ORDER BY month ASC
            `;

            const trends = await database.all(trendsQuery, params);

            // Get expiration trends for the next 12 months
            const expirationQuery = `
                SELECT 
                    strftime('%Y-%m', end_date) as month,
                    COUNT(*) as expiring
                FROM sows 
                WHERE end_date BETWEEN date('now') AND date('now', '+12 months')
                AND status = 'approved'
                AND ${whereClause}
                GROUP BY strftime('%Y-%m', end_date)
                ORDER BY month ASC
            `;

            const expirationTrends = await database.all(expirationQuery, params);

            res.json({
                success: true,
                data: {
                    creation_trends: trends,
                    expiration_trends: expirationTrends
                }
            });

        } catch (error) {
            console.error('Dashboard trends error:', error);
            res.status(500).json({
                success: false,
                message: 'Error fetching dashboard trends'
            });
        }
    }
);

// Get alerts for current user
router.get('/alerts',
    authenticateToken,
    async (req, res) => {
        try {
            const userId = req.user.id;
            const userRole = req.user.role;

            let alerts = [];

            // Role-based alerts
            if (userRole === 'line_manager' || userRole === 'admin') {
                // Pending approvals
                const pendingApprovals = await database.all(`
                    SELECT 
                        s.id,
                        s.title,
                        s.submitted_at,
                        r.resource_name,
                        a.name as agency_name
                    FROM sows s
                    LEFT JOIN resources r ON s.resource_id = r.id
                    LEFT JOIN agencies a ON s.agency_id = a.id
                    WHERE s.status = 'submitted'
                    ORDER BY s.submitted_at ASC
                `);

                alerts.push({
                    type: 'pending_approvals',
                    count: pendingApprovals.length,
                    items: pendingApprovals.slice(0, 5), // Show top 5
                    message: `${pendingApprovals.length} SOW(s) pending approval`
                });
            }

            // Expiring SOWs (for all users)
            let whereClause = '1=1';
            let params = [];

            if (userRole === 'consultant') {
                whereClause = 's.created_by = ?';
                params = [userId];
            }

            const expiringSoon = await database.all(`
                SELECT 
                    s.id,
                    s.title,
                    s.end_date,
                    r.resource_name,
                    a.name as agency_name
                FROM sows s
                LEFT JOIN resources r ON s.resource_id = r.id
                LEFT JOIN agencies a ON s.agency_id = a.id
                WHERE s.end_date BETWEEN date('now') AND date('now', '+30 days')
                AND s.status = 'approved'
                AND ${whereClause}
                ORDER BY s.end_date ASC
            `, params);

            if (expiringSoon.length > 0) {
                alerts.push({
                    type: 'expiring_soon',
                    count: expiringSoon.length,
                    items: expiringSoon.slice(0, 5),
                    message: `${expiringSoon.length} SOW(s) expiring within 30 days`
                });
            }

            // Expired SOWs
            const expired = await database.all(`
                SELECT 
                    s.id,
                    s.title,
                    s.end_date,
                    r.resource_name,
                    a.name as agency_name
                FROM sows s
                LEFT JOIN resources r ON s.resource_id = r.id
                LEFT JOIN agencies a ON s.agency_id = a.id
                WHERE s.end_date < date('now')
                AND s.status = 'approved'
                AND ${whereClause}
                ORDER BY s.end_date DESC
            `, params);

            if (expired.length > 0) {
                alerts.push({
                    type: 'expired',
                    count: expired.length,
                    items: expired.slice(0, 5),
                    message: `${expired.length} SOW(s) have expired`
                });
            }

            res.json({
                success: true,
                data: {
                    alerts,
                    total_alerts: alerts.reduce((sum, alert) => sum + alert.count, 0)
                }
            });

        } catch (error) {
            console.error('Dashboard alerts error:', error);
            res.status(500).json({
                success: false,
                message: 'Error fetching dashboard alerts'
            });
        }
    }
);

module.exports = router; 