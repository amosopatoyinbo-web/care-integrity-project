import api from './api';
/* Professional training (fixed in Phase 5b): api.get/post already return the response body,
   so these return it directly (they used to read a non-existent `.data` and always got undefined). */
const trainingApi = {
  getLessons:        ()                              => api.get('/training/lessons'),
  getLesson:         (lessonId)                      => api.get(`/training/lessons/${lessonId}`),
  getProgress:       ()                              => api.get('/training/progress'),
  getLessonProgress: (lessonId)                      => api.get(`/training/progress/${lessonId}`),
  startLesson:       (lessonId)                      => api.post(`/training/progress/${lessonId}/start`, {}),
  submitAssessment:  (lessonId, answers, timeSpent)  => api.post(`/training/progress/${lessonId}/submit`, { answers, timeSpent }),
  getCertificates:   ()                              => api.get('/training/certificates'),
  getCertificate:    (certificateId)                 => api.get(`/training/certificates/${certificateId}`),
  verifyCertificate: (certificateNumber)             => api.get(`/training/verify/${certificateNumber}`),
  adminGetLessons:   ()                              => api.get('/training/admin/lessons'),
  adminGetStats:     ()                              => api.get('/training/admin/stats'),
  adminGetCaregiverProgress: (caregiverId)           => api.get(`/training/admin/caregiver/${caregiverId}/progress`),
};
export default trainingApi;
