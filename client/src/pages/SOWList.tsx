import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Button,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Grid,
  Pagination,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  Add as AddIcon,
  Visibility as ViewIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { sowAPI } from '../utils/api';
import { SOW, SOWFilters } from '../types';
import { useAuth } from '../contexts/AuthContext';

const SOWList: React.FC = () => {
  const [sows, setSOWs] = useState<SOW[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [filters, setFilters] = useState<SOWFilters>({
    page: 1,
    limit: 10,
  });

  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetchSOWs();
  }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchSOWs = async () => {
    try {
      setLoading(true);
      const response = await sowAPI.getSOWs(filters);
      setSOWs(response.data);
      setPagination(response.pagination);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load SOWs');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (field: keyof SOWFilters, value: any) => {
    setFilters((prev: SOWFilters) => ({
      ...prev,
      [field]: value,
      page: 1, // Reset to first page when filtering
    }));
  };

  const handlePageChange = (event: React.ChangeEvent<unknown>, value: number) => {
    setFilters((prev: SOWFilters) => ({ ...prev, page: value }));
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

  const canEdit = (sow: SOW) => {
    return (user?.role === 'admin') || 
           (user?.role === 'consultant' && sow.created_by === user.id && sow.status !== 'approved');
  };

  const canDelete = (sow: SOW) => {
    return user?.role === 'admin';
  };

  if (loading && sows.length === 0) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Box display="flex" justifyContent="between" alignItems="center" mb={3}>
        <Typography variant="h4">SOW Management</Typography>
        {(user?.role === 'consultant' || user?.role === 'admin') && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => navigate('/sows/new')}
          >
            Create SOW
          </Button>
        )}
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Filters */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} md={3}>
              <TextField
                fullWidth
                size="small"
                placeholder="Search SOWs..."
                value={filters.search || ''}
                onChange={(e) => handleFilterChange('search', e.target.value)}
                InputProps={{
                  startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} />,
                }}
              />
            </Grid>
            <Grid item xs={12} md={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Status</InputLabel>
                <Select
                  value={filters.status || ''}
                  label="Status"
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                >
                  <MenuItem value="">All</MenuItem>
                  <MenuItem value="draft">Draft</MenuItem>
                  <MenuItem value="submitted">Submitted</MenuItem>
                  <MenuItem value="approved">Approved</MenuItem>
                  <MenuItem value="rejected">Rejected</MenuItem>
                  <MenuItem value="expired">Expired</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Priority</InputLabel>
                <Select
                  value={filters.priority || ''}
                  label="Priority"
                  onChange={(e) => handleFilterChange('priority', e.target.value)}
                >
                  <MenuItem value="">All</MenuItem>
                  <MenuItem value="low">Low</MenuItem>
                  <MenuItem value="medium">Medium</MenuItem>
                  <MenuItem value="high">High</MenuItem>
                  <MenuItem value="critical">Critical</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Per Page</InputLabel>
                <Select
                  value={filters.limit || 10}
                  label="Per Page"
                  onChange={(e) => handleFilterChange('limit', e.target.value)}
                >
                  <MenuItem value={10}>10</MenuItem>
                  <MenuItem value={25}>25</MenuItem>
                  <MenuItem value={50}>50</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* SOW Table */}
      <Card>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>SOW Number</TableCell>
                <TableCell>Title</TableCell>
                <TableCell>Resource</TableCell>
                <TableCell>Agency</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Priority</TableCell>
                <TableCell>End Date</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {sows.map((sow) => (
                <TableRow key={sow.id}>
                  <TableCell>{sow.sow_number}</TableCell>
                  <TableCell>{sow.title}</TableCell>
                  <TableCell>{sow.resource_name}</TableCell>
                  <TableCell>{sow.agency_name}</TableCell>
                  <TableCell>
                    <Chip 
                      label={sow.status} 
                      color={getStatusColor(sow.status) as any}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <Chip 
                      label={sow.priority} 
                      color={getPriorityColor(sow.priority) as any}
                      size="small"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>{formatDate(sow.end_date)}</TableCell>
                  <TableCell>
                    <IconButton 
                      size="small" 
                      onClick={() => navigate(`/sows/${sow.id}`)}
                      title="View Details"
                    >
                      <ViewIcon />
                    </IconButton>
                    {canEdit(sow) && (
                      <IconButton 
                        size="small" 
                        onClick={() => navigate(`/sows/${sow.id}/edit`)}
                        title="Edit SOW"
                      >
                        <EditIcon />
                      </IconButton>
                    )}
                    {canDelete(sow) && (
                      <IconButton 
                        size="small" 
                        color="error"
                        title="Delete SOW"
                      >
                        <DeleteIcon />
                      </IconButton>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        {sows.length === 0 && !loading && (
          <Box p={4} textAlign="center">
            <Typography color="textSecondary">
              No SOWs found matching your criteria
            </Typography>
            {(user?.role === 'consultant' || user?.role === 'admin') && (
              <Button
                variant="outlined"
                startIcon={<AddIcon />}
                onClick={() => navigate('/sows/new')}
                sx={{ mt: 2 }}
              >
                Create Your First SOW
              </Button>
            )}
          </Box>
        )}

        {loading && sows.length > 0 && (
          <Box display="flex" justifyContent="center" p={2}>
            <CircularProgress size={24} />
          </Box>
        )}
      </Card>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <Box display="flex" justifyContent="center" mt={3}>
          <Pagination
            count={pagination.totalPages}
            page={pagination.page}
            onChange={handlePageChange}
            color="primary"
          />
        </Box>
      )}
    </Box>
  );
};

export default SOWList; 