import React, { useState, useCallback } from 'react';
import Upload from './components/Upload';
import Quiz from './components/Quiz';
import Results from './components/Results';
import { retryQuiz } from './api';

function App() {
  const [appState, setAppState] = useState('upload'); // upload | quiz | results
  const [quizData, setQuizData] = useState(null);
  const [resultsData, setResultsData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleUploadComplete = useCallback((data) => {
    setQuizData(data);
    setError(null);
    setAppState('quiz');
  }, []);

  const handleQuizComplete = useCallback((results) => {
    setResultsData(results);
    setAppState('results');
  }, []);

  const handleError = useCallback((msg) => {
    setError(msg);
    setLoading(false);
  }, []);

  const handleReset = useCallback(() => {
    setQuizData(null);
    setResultsData(null);
    setError(null);
    setLoading(false);
    setAppState('upload');
  }, []);

  const handleRetry = useCallback(async () => {
    if (!resultsData?.quiz_id) return;
    setLoading(true);
    setError(null);
    try {
      const newQuizData = await retryQuiz(resultsData.quiz_id);
      setQuizData(newQuizData);
      setResultsData(null);
      setAppState('quiz');
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Failed to start retry.');
    } finally {
      setLoading(false);
    }
  }, [resultsData]);

  const steps = [
    { key: 'upload', label: 'Upload', icon: '📄' },
    { key: 'quiz', label: 'Quiz', icon: '❓' },
    { key: 'results', label: 'Results', icon: '📊' },
  ];

  const stepIndex = { upload: 0, quiz: 1, results: 2 };
  const currentIdx = stepIndex[appState] ?? 0;

  return (
    <div className="min-h-screen">
      <header className="bg-white shadow-sm border-b border-gray-200 print:hidden">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="text-3xl" role="img" aria-label="brain">🧠</span>
            <div>
              <h1 className="text-xl font-bold text-gray-900">AI Quiz Generator</h1>
              <p className="text-xs text-gray-500">Turn PowerPoint into Interactive Quizzes</p>
            </div>
          </div>
          {appState !== 'upload' && (
            <button onClick={handleReset} className="btn-secondary text-sm py-1.5 px-4">
              ↺ New Quiz
            </button>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {/* Step indicator */}
        <div className="mb-8 print:hidden">
          <div className="flex items-center justify-center space-x-2 sm:space-x-4">
            {steps.map((step, index) => (
              <React.Fragment key={step.key}>
                <div className="flex items-center">
                  <div className={`flex items-center justify-center w-10 h-10 rounded-full text-sm font-semibold transition-all duration-300 ${
                    appState === step.key
                      ? 'bg-primary-600 text-white shadow-lg scale-110'
                      : index < currentIdx
                      ? 'bg-green-500 text-white'
                      : 'bg-gray-200 text-gray-500'
                  }`}>
                    {index < currentIdx ? '✓' : step.icon}
                  </div>
                  <span className={`hidden sm:block ml-2 text-sm font-medium ${
                    appState === step.key ? 'text-primary-600' : 'text-gray-500'
                  }`}>
                    {step.label}
                  </span>
                </div>
                {index < steps.length - 1 && (
                  <div className={`h-0.5 w-8 sm:w-16 transition-all duration-300 ${
                    index < currentIdx ? 'bg-green-500' : 'bg-gray-200'
                  }`} />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg animate-fade-in print:hidden">
            <div className="flex items-start">
              <span className="text-red-500 mr-2 text-lg">⚠️</span>
              <div className="flex-1">
                <p className="text-red-800 font-medium">Error</p>
                <p className="text-red-600 text-sm mt-1">{error}</p>
              </div>
              <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 ml-2">✕</button>
            </div>
          </div>
        )}

        <div className="animate-fade-in">
          {appState === 'upload' && (
            <Upload
              onUploadComplete={handleUploadComplete}
              onError={handleError}
              loading={loading}
              setLoading={setLoading}
            />
          )}
          {appState === 'quiz' && (
            <Quiz
              quizData={quizData}
              onQuizComplete={handleQuizComplete}
              onError={handleError}
              onBack={handleReset}
            />
          )}
          {appState === 'results' && (
            <Results
              results={resultsData}
              onRestart={handleReset}
              onRetry={handleRetry}
            />
          )}
        </div>
      </main>

      <footer className="text-center py-6 text-gray-400 text-xs print:hidden">
        AI Quiz Generator &copy; {new Date().getFullYear()}
      </footer>
    </div>
  );
}

export default App;
