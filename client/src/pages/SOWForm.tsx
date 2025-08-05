import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Box,
  Typography,
  Card,
  CardContent,
  TextField,
  Button,
  Grid,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Alert,
  CircularProgress,
} from '@mui/material';
import { Save as SaveIcon, Cancel as CancelIcon } from '@mui/icons-material';
import { sowAPI, agencyAPI, resourceAPI } from '../utils/api';
import { CreateSOWForm, Agency, Resource } from '../types';

const SOWForm: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = !!id;

  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(isEdit);
  const [error, setError] = useState('');
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  
  const [formData, setFormData] = useState<CreateSOWForm>({
    resource_id: 0,
    agency_id: 0,
    title: '',
    description: '',
    start_date: '',
    end_date: '',
    estimated_cost: undefined,
    priority: 'medium',
    notes: '',
  });

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (isEdit && id) {
      loadSOWData(parseInt(id));
    }
  }, [isEdit, id]);

  const loadInitialData = async () => {
    try {
      // Load agencies (always works since it's hardcoded)
      const agencyData = await agencyAPI.getAgencies();
      setAgencies(Array.isArray(agencyData) ? agencyData : []);
      
      // Load resources (might fail if API is down)
      try {
        const resourceData = await resourceAPI.getResources();
        setResources(Array.isArray(resourceData?.data) ? resourceData.data : []);
      } catch (resourceErr) {
        console.error('Failed to load resources:', resourceErr);
        setResources([]);
        setError('Warning: Could not load resources. Please check your connection.');
      }
    } catch (err) {
      console.error('Failed to load initial data:', err);
      setError('Failed to load initial data. Please refresh the page.');
      // Set empty arrays as fallback
      setAgencies([]);
      setResources([]);
    }
  };

  const loadSOWData = async (sowId: number) => {
    try {
      setInitialLoading(true);
      const sow = await sowAPI.getSOW(sowId);
      setFormData({
        resource_id: sow.resource_id,
        agency_id: sow.agency_id,
        title: sow.title,
        description: sow.description || '',
        start_date: sow.start_date,
        end_date: sow.end_date,
        estimated_cost: sow.estimated_cost,
        priority: sow.priority,
        notes: sow.notes || '',
      });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load SOW data');
    } finally {
      setInitialLoading(false);
    }
  };

  const handleInputChange = (field: keyof CreateSOWForm, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isEdit && id) {
        await sowAPI.updateSOW(parseInt(id), formData);
      } else {
        await sowAPI.createSOW(formData);
      }
      navigate('/sows');
    } catch (err: any) {
      setError(err.response?.data?.message || `Failed to ${isEdit ? 'update' : 'create'} SOW`);
    } finally {
      setLoading(false);
    }
  };

  const isFormValid = () => {
    return formData.resource_id > 0 &&
           formData.agency_id > 0 &&
           formData.title.trim() &&
           formData.start_date &&
           formData.end_date &&
           new Date(formData.end_date) > new Date(formData.start_date);
  };

  if (initialLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        {isEdit ? 'Edit SOW' : 'Create New SOW'}
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      <Card>
        <CardContent>
          <Box component="form" onSubmit={handleSubmit}>
            <Grid container spacing={3}>
              {/* Resource Selection */}
              <Grid item xs={12} md={6}>
                <FormControl fullWidth required>
                  <InputLabel>Resource</InputLabel>
                  <Select
                    value={formData.resource_id}
                    label="Resource"
                    onChange={(e) => handleInputChange('resource_id', e.target.value)}
                  >
                    {resources && resources.length > 0 ? resources.map((resource) => (
                      <MenuItem key={resource.id} value={resource.id}>
                        {resource.resource_name} ({resource.employee_id})
                      </MenuItem>
                    )) : (
                      <MenuItem disabled>No resources available</MenuItem>
                    )}
                  </Select>
                </FormControl>
              </Grid>

              {/* Agency Selection */}
              <Grid item xs={12} md={6}>
                <FormControl fullWidth required>
                  <InputLabel>Agency</InputLabel>
                  <Select
                    value={formData.agency_id}
                    label="Agency"
                    onChange={(e) => handleInputChange('agency_id', e.target.value)}
                  >
                    {agencies && agencies.length > 0 ? agencies.map((agency) => (
                      <MenuItem key={agency.id} value={agency.id}>
                        {agency.name}
                      </MenuItem>
                    )) : (
                      <MenuItem disabled>No agencies available</MenuItem>
                    )}
                  </Select>
                </FormControl>
              </Grid>

              {/* Title */}
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  required
                  label="SOW Title"
                  value={formData.title}
                  onChange={(e) => handleInputChange('title', e.target.value)}
                  helperText="Provide a clear, descriptive title for this SOW"
                />
              </Grid>

              {/* Description */}
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  rows={4}
                  label="Description"
                  value={formData.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  helperText="Detailed description of the work to be performed"
                />
              </Grid>

              {/* Start Date */}
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  required
                  type="date"
                  label="Start Date"
                  value={formData.start_date}
                  onChange={(e) => handleInputChange('start_date', e.target.value)}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              {/* End Date */}
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  required
                  type="date"
                  label="End Date"
                  value={formData.end_date}
                  onChange={(e) => handleInputChange('end_date', e.target.value)}
                  InputLabelProps={{ shrink: true }}
                  error={Boolean(formData.start_date && formData.end_date && new Date(formData.end_date) <= new Date(formData.start_date))}
                  helperText={
                    formData.start_date && formData.end_date && new Date(formData.end_date) <= new Date(formData.start_date)
                      ? "End date must be after start date"
                      : ""
                  }
                />
              </Grid>

              {/* Estimated Cost */}
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  type="number"
                  label="Estimated Cost"
                  value={formData.estimated_cost || ''}
                  onChange={(e) => handleInputChange('estimated_cost', e.target.value ? parseFloat(e.target.value) : undefined)}
                  InputProps={{
                    startAdornment: '$',
                  }}
                  helperText="Optional - estimated cost for this SOW"
                />
              </Grid>

              {/* Priority */}
              <Grid item xs={12} md={6}>
                <FormControl fullWidth>
                  <InputLabel>Priority</InputLabel>
                  <Select
                    value={formData.priority}
                    label="Priority"
                    onChange={(e) => handleInputChange('priority', e.target.value)}
                  >
                    <MenuItem value="low">Low</MenuItem>
                    <MenuItem value="medium">Medium</MenuItem>
                    <MenuItem value="high">High</MenuItem>
                    <MenuItem value="critical">Critical</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              {/* Notes */}
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  rows={3}
                  label="Notes"
                  value={formData.notes}
                  onChange={(e) => handleInputChange('notes', e.target.value)}
                  helperText="Additional notes or comments"
                />
              </Grid>
            </Grid>

            {/* Action Buttons */}
            <Box display="flex" gap={2} mt={4}>
              <Button
                type="submit"
                variant="contained"
                startIcon={loading ? <CircularProgress size={20} /> : <SaveIcon />}
                disabled={!isFormValid() || loading}
              >
                {loading ? 'Saving...' : (isEdit ? 'Update SOW' : 'Create SOW')}
              </Button>
              <Button
                variant="outlined"
                startIcon={<CancelIcon />}
                onClick={() => navigate('/sows')}
                disabled={loading}
              >
                Cancel
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};

export default SOWForm; 