import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor for auth tokens
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Chatbot service
export const chatbotService = {
  ask: async (query: string) => {
    const response = await api.post('/chatbot/ask', { query });
    return response.data;
  },
};

// Employee service
export const employeeService = {
  getAll: async (params?: { search?: string; department?: string; page?: number; limit?: number }) => {
    const response = await api.get('/employees', { params });
    return response.data;
  },
  getById: async (id: string) => {
    const response = await api.get(`/employees/${id}`);
    return response.data;
  },
  getAttritionRisk: async (id: string) => {
    const response = await api.get(`/employees/${id}/attrition-risk`);
    return response.data;
  },
};

// Analytics service
export const analyticsService = {
  getSummary: async () => {
    const response = await api.get('/analytics/summary');
    return response.data;
  },
  getDepartmentDistribution: async () => {
    const response = await api.get('/analytics/department-distribution');
    return response.data;
  },
  getAttritionRisk: async () => {
    const response = await api.get('/analytics/attrition-risk');
    return response.data;
  },
};

// Jobs service
export const jobsService = {
  getAll: async (params?: { department?: string; position?: string; status?: string; page?: number; limit?: number }) => {
    const response = await api.get('/jobs', { params });
    return response.data;
  },
  getById: async (jobId: string) => {
    const response = await api.get(`/jobs/${jobId}`);
    return response.data;
  },
  listIds: async () => {
    const response = await api.get('/jobs/ids/list');
    return response.data;
  },
  create: async (job: {
    JobID?: string;
    Position: string;
    Department: string;
    RequiredSkills?: string[];
    ExperienceRequired?: number;
    EducationRequired?: string;
    Status?: string;
  }) => {
    const response = await api.post('/jobs', job);
    return response.data;
  },
  seedBasic: async () => {
    const response = await api.post('/jobs/seed-basic');
    return response.data;
  },
};

// Agents service
export const agentsService = {
  screenResume: async (resumeText: string, jobId?: string, department?: string) => {
    const response = await api.post('/agents/resume-screening', {
      resume_text: resumeText,
      job_id: jobId,
      department,
    });
    return response.data;
  },
  scheduleMeeting: async (query: string, participants?: string[], duration?: number) => {
    const response = await api.post('/agents/schedule-meeting', {
      user_query: query,
      participants,
      duration_minutes: duration,
    });
    return response.data;
  },
  getScreeningResults: async (jobId?: string) => {
    const params = jobId ? { job_id: jobId } : {};
    const response = await api.get('/agents/screening-results', { params });
    return response.data;
  },
  getScheduledMeetings: async (status?: string) => {
    const params = status ? { status } : {};
    const response = await api.get('/agents/scheduled-meetings', { params });
    return response.data;
  },
};

