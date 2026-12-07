import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}` : '/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.message || error.message || 'Something went wrong';
    return Promise.reject(new Error(message));
  }
);

// ── Auth types ────────────────────────────────────────────────────────────────
export interface SignupData { username: string; email: string; password: string; }
export interface LoginData  { email: string; password: string; }
export interface AuthUser   { _id: string; username: string; email: string; createdAt: string; }

export const authAPI = {
  signup:           (data: SignupData) => api.post<{ message: string; email: string }>('/auth/signup', data),
  verifyOTP:        (email: string, otp: string) => api.post<{ message: string }>('/auth/verify-otp', { email, otp }),
  resendOTP:        (email: string) => api.post<{ message: string }>('/auth/resend-otp', { email }),
  login:            (data: LoginData) => api.post<{ message: string; token: string; user: AuthUser }>('/auth/login', data),
  getMe:            () => api.get<{ user: AuthUser }>('/auth/me'),
  forgotPassword:   (email: string) => api.post<{ message: string }>('/auth/forgot-password', { email }),
  verifyResetOtp:   (email: string, otp: string) => api.post<{ message: string; resetToken: string }>('/auth/verify-reset-otp', { email, otp }),
  resetPassword:    (resetToken: string, newPassword: string) => api.post<{ message: string }>('/auth/reset-password', { resetToken, newPassword }),
};

// ── Learning types ────────────────────────────────────────────────────────────
export interface AnimationStep { label: string; description: string; highlight: boolean; }

export interface ContentSection {
  heading: string; body: string; code?: string | null; icon?: string;
}

export interface ModuleContent {
  overview: string;
  sections: ContentSection[];
  keyPoints: string[];
  animationSteps: AnimationStep[];
  example: string;
}

export interface FailureCase {
  title: string; icon: string; scenario: string;
  impact: string; resolution: string;
  animationSteps: AnimationStep[];
}

export interface InterviewQuestion {
  question: string; answer: string; icon: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface QuizQuestion {
  question: string; options: string[]; scenario: boolean;
}

export interface QuizConfig {
  timeLimitSeconds: number; maxAttempts: number;
  passingPercent: number; questionCount?: number;
}

export interface LearningModule {
  _id: string;
  topicSlug: string;
  order: number;
  type: 'content' | 'failureCases' | 'interview' | 'quiz';
  title: string;
  content?: ModuleContent;
  failureCases?: FailureCase[];
  interviewQuestions?: InterviewQuestion[];
  quizConfig?: QuizConfig;
}

export interface QuizData {
  moduleId: string; title: string; topicSlug: string;
  timeLimitSeconds: number; maxAttempts: number; passingPercent: number;
  attemptsTaken: number; attemptsRemaining: number; alreadyPassed: boolean;
  questions: QuizQuestion[];
}

export interface QuizResult {
  score: number; passed: boolean; correct: number; total: number;
  passingPercent: number; attemptsRemaining: number; flagged: boolean;
  results: {
    question: string; options: string[]; selected: number;
    correctIndex: number; explanation: string; isCorrect: boolean;
  }[];
}

export const learningAPI = {
  getModules:       (slug: string) => api.get<{ modules: LearningModule[] }>(`/learning/topics/${slug}/modules`),
  getProgress:      (slug: string) => api.get<{ completedModuleIds: string[] }>(`/learning/topics/${slug}/progress`),
  markComplete:     (moduleId: string, topicSlug: string) =>
                      api.post<{ message: string }>('/learning/progress/complete', { moduleId, topicSlug }),
};

export const quizAPI = {
  getQuiz:          (moduleId: string) => api.get<QuizData>(`/quiz/${moduleId}`),
  submitAttempt:    (moduleId: string, payload: {
                      answers: number[]; timeTaken: number;
                      flagged: boolean; flagCount: number;
                    }) => api.post<QuizResult>(`/quiz/${moduleId}/attempt`, payload),
};

export const activityAPI = {
  log:              () => api.post<{ message: string }>('/activity/log'),
  getStreak:        () => api.get<{
                      activityMap: Record<string, number>;
                      total: number; currentStreak: number;
                      longestStreak: number; today: string;
                    }>('/activity/streak'),
};

// ── AI Assessment API (Python FastAPI backend) ────────────────────────────────
const AI_BASE = import.meta.env.VITE_AI_API_URL || 'http://localhost:8000';

const aiAxios = axios.create({
  baseURL: AI_BASE,
  headers: { 'Content-Type': 'application/json' },
});

aiAxios.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

aiAxios.interceptors.response.use(
  (res) => res.data,
  (err) => {
    const detail = err.response?.data?.detail;
    const message = typeof detail === 'string'
      ? detail
      : err.response?.data?.message || err.message || 'AI service error';
    const e: any = new Error(message);
    e.status = err.response?.status;
    e.detail = detail;
    return Promise.reject(e);
  }
);

export const aiApi = {
  generateQuiz: (): Promise<{ message: string; assessment_id: string; topics_covered: string[]; question_count: number }> =>
    aiAxios.post('/api/assessment/generate') as any,

  adminTrigger: (): Promise<{ message: string; assessment_id: string }> =>
    aiAxios.post('/api/assessment/admin/trigger') as any,

  getCurrentQuiz: (): Promise<{ assessment_id: string; week_start: string; week_end: string; topics_covered: string[]; questions: { question_number: number; question_text: string; options: { key: string; text: string }[]; difficulty: string; topic_title: string; question_type: string }[]; already_submitted: boolean }> =>
    aiAxios.get('/api/assessment/current') as any,

  submitQuiz: (assessmentId: string, answers: { question_number: number; selected_answer: string }[]): Promise<{ result_id: string; score_percent: number; correct_count: number; total_questions: number; grade: string }> =>
    aiAxios.post(`/api/assessment/submit/${assessmentId}`, { answers }) as any,

  getResults: (resultId: string): Promise<any> =>
    aiAxios.get(`/api/assessment/results/${resultId}`) as any,

  getHistory: (): Promise<any[]> =>
    aiAxios.get('/api/assessment/history') as any,
};

  getHistory: () =>
    aiAxios.get('/api/assessment/history'),
};

export default api;
