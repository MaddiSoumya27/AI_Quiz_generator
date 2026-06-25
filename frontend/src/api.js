import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 180000,
  headers: { 'Accept': 'application/json' },
});

export const uploadPPT = async (file, numQuestions, difficulty, language = 'english') => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('num_questions', numQuestions);
  formData.append('difficulty', difficulty);
  formData.append('language', language);
  const response = await api.post('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const submitAnswers = async (quizId, answers, playerName = 'Anonymous') => {
  const response = await api.post('/submit', { quiz_id: quizId, answers, player_name: playerName });
  return response.data;
};

export const retryQuiz = async (quizId) => {
  const response = await api.post('/retry', { quiz_id: quizId });
  return response.data;
};

export const getQuiz = async (quizId) => {
  const response = await api.get(`/quiz/${quizId}`);
  return response.data;
};

export const generateSummary = async (quizId) => {
  const response = await api.post('/summary', { quiz_id: quizId });
  return response.data;
};

export const generateWeakTopicsSummary = async (quizId, wrongQuestions) => {
  const response = await api.post('/weak-topics-summary', { quiz_id: quizId, wrong_questions: wrongQuestions });
  return response.data;
};

export const getLeaderboard = async (limit = 10) => {
  const response = await api.get(`/leaderboard?limit=${limit}`);
  return response.data;
};

export const checkHealth = async () => {
  const response = await api.get('/');
  return response.data;
};

export default api;