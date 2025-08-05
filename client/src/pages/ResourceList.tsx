import React, { useEffect, useState, useCallback } from 'react';
import {
  Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, 
  DialogTitle, IconButton, Table, TableBody, TableCell, TableContainer, 
  TableHead, TablePagination, TableRow, TextField, Typography, Alert, 
  CircularProgress, FormControl, InputLabel, Select, MenuItem, Grid
} from '@mui/material';
import {
  Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon, Work as WorkIcon,
  Search as SearchIcon, Refresh as RefreshIcon, Email as EmailIcon
} from '@mui/icons-material';
import { resourceAPI } from '../utils/api';
import { Resource, PaginatedResponse } from '../types';
import { useAuth } from '../contexts/AuthContext';

const ResourceList: React.FC = () => {
  // State management
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [totalResources, setTotalResources] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  
  // Dialog states
  const [createDialog, setCreateDialog] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(false);
  const [selectedResource, setSelectedResource] = useState<Resource | null>(null);
  
  // Form data for creating resources
  const [formData, setFormData] = useState({
    resource_name: '', employee_id: '', email: '', department: '', skill_set: ''
  });

  const { user } = useAuth();

  // Fetch resources
  const fetchResources = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      
      const response: PaginatedResponse<Resource> = await resourceAPI.getResources({
        page: page + 1,
        limit: rowsPerPage,
        search: searchTerm || undefined,
        department: departmentFilter !== 'all' ? departmentFilter : undefined,
      });
      
      setResources(response?.data || []);
      setTotalResources(response?.pagination?.total || 0);
    } catch (err: any) {
      console.error('Resources fetch error:', err);
      setError(err.response?.data?.message || 'Failed to load resources');
      setResources([]);
      setTotalResources(0);
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage, searchTerm, departmentFilter]);

  useEffect(() => {
    fetchResources();
  }, [fetchResources]);

  // Create resource
  const handleCreateResource = async () => {
    try {
      await resourceAPI.createResource(formData);
      setCreateDialog(false);
      setFormData({ resource_name: '', employee_id: '', email: '', department: '', skill_set: '' });
      fetchResources();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create resource');
    }
  };

  // Delete resource
  const handleDeleteResource = async () => {
    if (!selectedResource) return;
    try {
      await resourceAPI.deleteResource(selectedResource.id);
      setDeleteDialog(false);
      setSelectedResource(null);
      fetchResources();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete resource');
    }
  };

  // Get unique departments for filter
  const departments = Array.from(new Set((resources || []).map(r => r.department).filter(Boolean)));

  if (loading && resources.length === 0) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {/* Header with controls */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5">Resource Management</Typography>
        <Box display="flex" gap={2} alignItems="center">
          <TextField
            size="small"
            placeholder="Search resources..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            InputProps={{ startAdornment: <SearchIcon sx={{ mr: 1, color: 'action.active' }} /> }}
          />
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>Department</InputLabel>
            <Select value={departmentFilter} label="Department" onChange={(e) => setDepartmentFilter(e.target.value)}>
              <MenuItem value="all">All Departments</MenuItem>
              {(departments || []).map((dept) => (
                <MenuItem key={dept} value={dept}>{dept}</MenuItem>
              ))}
            </Select>
          </FormControl>
          {user?.role === 'admin' && (
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateDialog(true)}>
              Add Resource
            </Button>
          )}
          <IconButton onClick={fetchResources}><RefreshIcon /></IconButton>
        </Box>
      </Box>

      {/* Resources table */}
      <Card>
        <CardContent>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Resource</TableCell>
                  <TableCell>Employee ID</TableCell>
                  <TableCell>Department</TableCell>
                  <TableCell>Skills</TableCell>
                  <TableCell>Status</TableCell>
                  {user?.role === 'admin' && <TableCell>Actions</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {(resources || []).map((resource) => (
                  <TableRow key={resource.id}>
                    <TableCell>
                      <Box display="flex" alignItems="center">
                        <WorkIcon sx={{ mr: 1, color: 'action.active' }} />
                        <Box>
                          <Typography variant="subtitle2">{resource.resource_name}</Typography>
                          {resource.email && (
                            <Box display="flex" alignItems="center">
                              <EmailIcon sx={{ fontSize: 14, mr: 0.5, color: 'action.active' }} />
                              <Typography variant="body2" color="text.secondary">{resource.email}</Typography>
                            </Box>
                          )}
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell>{resource.employee_id || 'N/A'}</TableCell>
                    <TableCell>{resource.department || 'N/A'}</TableCell>
                    <TableCell>
                      {resource.skill_set ? (
                        <Chip label={resource.skill_set} size="small" />
                      ) : 'N/A'}
                    </TableCell>
                    <TableCell>
                      <Chip 
                        label={resource.is_active ? 'Active' : 'Inactive'} 
                        size="small" 
                        color={resource.is_active ? 'success' : 'default'} 
                      />
                    </TableCell>
                    {user?.role === 'admin' && (
                      <TableCell>
                        <IconButton size="small" onClick={() => { setSelectedResource(resource); setDeleteDialog(true); }}>
                          <DeleteIcon />
                        </IconButton>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          
          <TablePagination
            component="div"
            count={totalResources}
            page={page}
            onPageChange={(_, newPage) => setPage(newPage)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value)); setPage(0); }}
          />
        </CardContent>
      </Card>

      {/* Create Resource Dialog */}
      {user?.role === 'admin' && (
        <Dialog open={createDialog} onClose={() => setCreateDialog(false)} maxWidth="sm" fullWidth>
          <DialogTitle>Create New Resource</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Resource Name"
                  value={formData.resource_name}
                  onChange={(e) => setFormData({ ...formData, resource_name: e.target.value })}
                  required
                />
              </Grid>
              <Grid item xs={6}>
                <TextField
                  fullWidth
                  label="Employee ID"
                  value={formData.employee_id}
                  onChange={(e) => setFormData({ ...formData, employee_id: e.target.value })}
                />
              </Grid>
              <Grid item xs={6}>
                <TextField
                  fullWidth
                  label="Email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </Grid>
              <Grid item xs={6}>
                <TextField
                  fullWidth
                  label="Department"
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                />
              </Grid>
              <Grid item xs={6}>
                <TextField
                  fullWidth
                  label="Skill Set"
                  value={formData.skill_set}
                  onChange={(e) => setFormData({ ...formData, skill_set: e.target.value })}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setCreateDialog(false)}>Cancel</Button>
            <Button onClick={handleCreateResource} variant="contained">Create Resource</Button>
          </DialogActions>
        </Dialog>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialog} onClose={() => setDeleteDialog(false)}>
        <DialogTitle>Confirm Delete</DialogTitle>
        <DialogContent>
          Are you sure you want to delete resource "{selectedResource?.resource_name}"?
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialog(false)}>Cancel</Button>
          <Button onClick={handleDeleteResource} variant="contained" color="error">Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ResourceList; 