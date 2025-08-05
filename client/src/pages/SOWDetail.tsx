import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Chip,
  Button,
  Divider,
  Alert,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from '@mui/material';
import {
  Edit as EditIcon,
  CheckCircle as ApproveIcon,
  Cancel as RejectIcon,
  ArrowBack as BackIcon,
} from '@mui/icons-material';
import { sowAPI } from '../utils/api';
import { SOW } from '../types';
import { useAuth } from '../contexts/AuthContext';

const SOWDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [sow, setSOW] = useState<SOW | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [approvalDialog, setApprovalDialog] = useState<{
    open: boolean;
    action: 'approve' | 'reject' | null;
    notes: string;
  }>({
    open: false,
    action: null,
    notes: '',
  });

  useEffect(() => {
    if (id) {
      loadSOW(parseInt(id));
    }
  }, [id]);

  const loadSOW = async (sowId: number) => {
    try {
      setLoading(true);
      const sowData = await sowAPI.getSOW(sowId);
      setSOW(sowData);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load SOW details');
    } finally {
      setLoading(false);
    }
  };

  const handleApprovalAction = async () => {
    if (!sow || !approvalDialog.action) return;

    try {
      await sowAPI.approveSOW(sow.id, approvalDialog.action, approvalDialog.notes);
      setApprovalDialog({ open: false, action: null, notes: '' });
      loadSOW(sow.id); // Reload to get updated status
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to process approval');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved': return 'success';
      case 'submitted': return 'warning';
      case 'rejected': return 'error';
      case 'expired': return 'error';
      default: return 'default';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical': return 'error';
      case 'high': return 'warning';
      case 'medium': return 'info';
      case 'low': return 'default';
      default: return 'default';
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const formatCurrency = (amount: number | undefined) => {
    if (!amount) return 'Not specified';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const canEdit = () => {
    if (!sow || !user) return false;
    return (user.role === 'admin') || 
           (user.role === 'consultant' && sow.created_by === user.id && sow.status !== 'approved');
  };

  const canApprove = () => {
    if (!sow || !user) return false;
    return (user.role === 'line_manager' || user.role === 'admin') && sow.status === 'submitted';
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (error || !sow) {
    return (
      <Box>
        <Alert severity="error" sx={{ mb: 3 }}>
          {error || 'SOW not found'}
        </Alert>
        <Button startIcon={<BackIcon />} onClick={() => navigate('/sows')}>
          Back to SOWs
        </Button>
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box>
          <Button
            startIcon={<BackIcon />}
            onClick={() => navigate('/sows')}
            sx={{ mb: 1 }}
          >
            Back to SOWs
          </Button>
          <Typography variant="h4">SOW Details</Typography>
          <Typography variant="subtitle1" color="textSecondary">
            {sow.sow_number}
          </Typography>
        </Box>
        
        <Box display="flex" gap={1}>
          {canEdit() && (
            <Button
              variant="outlined"
              startIcon={<EditIcon />}
              onClick={() => navigate(`/sows/${sow.id}/edit`)}
            >
              Edit
            </Button>
          )}
          {canApprove() && (
            <>
              <Button
                variant="contained"
                color="success"
                startIcon={<ApproveIcon />}
                onClick={() => setApprovalDialog({ open: true, action: 'approve', notes: '' })}
              >
                Approve
              </Button>
              <Button
                variant="contained"
                color="error"
                startIcon={<RejectIcon />}
                onClick={() => setApprovalDialog({ open: true, action: 'reject', notes: '' })}
              >
                Reject
              </Button>
            </>
          )}
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* SOW Information */}
      <Grid container spacing={3}>
        {/* Basic Information */}
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Basic Information
              </Typography>
              
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <Typography variant="subtitle2" color="textSecondary">
                    Title
                  </Typography>
                  <Typography variant="body1" gutterBottom>
                    {sow.title}
                  </Typography>
                </Grid>

                {sow.description && (
                  <Grid item xs={12}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Description
                    </Typography>
                    <Typography variant="body1" gutterBottom>
                      {sow.description}
                    </Typography>
                  </Grid>
                )}

                <Grid item xs={12} md={6}>
                  <Typography variant="subtitle2" color="textSecondary">
                    Start Date
                  </Typography>
                  <Typography variant="body1">
                    {formatDate(sow.start_date)}
                  </Typography>
                </Grid>

                <Grid item xs={12} md={6}>
                  <Typography variant="subtitle2" color="textSecondary">
                    End Date
                  </Typography>
                  <Typography variant="body1">
                    {formatDate(sow.end_date)}
                  </Typography>
                </Grid>

                <Grid item xs={12} md={6}>
                  <Typography variant="subtitle2" color="textSecondary">
                    Estimated Cost
                  </Typography>
                  <Typography variant="body1">
                    {formatCurrency(sow.estimated_cost)}
                  </Typography>
                </Grid>

                <Grid item xs={12} md={6}>
                  <Typography variant="subtitle2" color="textSecondary">
                    Priority
                  </Typography>
                  <Chip 
                    label={sow.priority} 
                    color={getPriorityColor(sow.priority) as any}
                    size="small"
                  />
                </Grid>

                {sow.notes && (
                  <Grid item xs={12}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Notes
                    </Typography>
                    <Typography variant="body1">
                      {sow.notes}
                    </Typography>
                  </Grid>
                )}
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Status and Metadata */}
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Status & Details
              </Typography>
              
              <Box mb={2}>
                <Typography variant="subtitle2" color="textSecondary">
                  Status
                </Typography>
                <Chip 
                  label={sow.status} 
                  color={getStatusColor(sow.status) as any}
                  sx={{ mt: 0.5 }}
                />
              </Box>

              <Divider sx={{ my: 2 }} />

              <Box mb={2}>
                <Typography variant="subtitle2" color="textSecondary">
                  Resource
                </Typography>
                <Typography variant="body1">
                  {sow.resource_name}
                </Typography>
                {sow.employee_id && (
                  <Typography variant="body2" color="textSecondary">
                    {sow.employee_id}
                  </Typography>
                )}
              </Box>

              <Box mb={2}>
                <Typography variant="subtitle2" color="textSecondary">
                  Agency
                </Typography>
                <Typography variant="body1">
                  {sow.agency_name}
                </Typography>
              </Box>

              <Divider sx={{ my: 2 }} />

              <Box mb={2}>
                <Typography variant="subtitle2" color="textSecondary">
                  Created By
                </Typography>
                <Typography variant="body1">
                  {sow.created_by_name}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  {formatDate(sow.created_at)}
                </Typography>
              </Box>

              {sow.approved_by_name && (
                <Box mb={2}>
                  <Typography variant="subtitle2" color="textSecondary">
                    Approved By
                  </Typography>
                  <Typography variant="body1">
                    {sow.approved_by_name}
                  </Typography>
                  {sow.approved_at && (
                    <Typography variant="body2" color="textSecondary">
                      {formatDate(sow.approved_at)}
                    </Typography>
                  )}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Approval Dialog */}
      <Dialog 
        open={approvalDialog.open} 
        onClose={() => setApprovalDialog({ open: false, action: null, notes: '' })}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          {approvalDialog.action === 'approve' ? 'Approve SOW' : 'Reject SOW'}
        </DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            multiline
            rows={4}
            label="Notes (Optional)"
            value={approvalDialog.notes}
            onChange={(e) => setApprovalDialog(prev => ({ ...prev, notes: e.target.value }))}
            placeholder={
              approvalDialog.action === 'approve' 
                ? 'Add any approval comments...'
                : 'Please provide reason for rejection...'
            }
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setApprovalDialog({ open: false, action: null, notes: '' })}>
            Cancel
          </Button>
          <Button 
            onClick={handleApprovalAction}
            variant="contained"
            color={approvalDialog.action === 'approve' ? 'success' : 'error'}
          >
            {approvalDialog.action === 'approve' ? 'Approve' : 'Reject'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default SOWDetail; 