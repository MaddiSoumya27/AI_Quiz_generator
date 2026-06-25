import React, { useState, useEffect, useCallback, useRef } from 'react';
import { submitAnswers } from '../api';

const BLOOM_COLORS = {
  Remember: 'bg-gray-100 text-gray-700',
  Understand: 'bg-blue-100 text-blue-700',
  Apply: 'bg-green-100 text-green-700',
  Analyze: 'bg-yellow-100 text-yellow-700',
  Evaluate: 'bg-orange-100 text-orange-700',
  Create: 'bg-purple-100 text-purple-700',
};

function Quiz({ quizData, onQuizComplete, onError, onBack }) {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(quizData?.time_limit || 0);
  const [questionTimes, setQuestionTimes] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [quizStarted, setQuizStarted] = useState(false);
  const [playerName, setPlayerName] = useState('');
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const timerRef = useRef(null);
  const questionStartRef = useRef(Date.now());
  const synthRef = useRef(window.speechSynthesis);

  const questions = quizData?.questions || [];
  const totalQuestions = questions.length;

  // Use a ref for handleSubmit so the timer closure always has the latest reference
  const handleSubmitRef = useRef(null);

  useEffect(() => {
    if (quizStarted && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            // Use setTimeout to avoid calling handleSubmit inside setState updater
            setTimeout(() => {
              if (handleSubmitRef.current) {
                handleSubmitRef.current();
              }
            }, 0);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [quizStarted, timeLeft > 0]);

  useEffect(() => () => clearInterval(timerRef.current), []);

  // Stop TTS on unmount
  useEffect(() => {
    return () => {
      if (synthRef.current) {
        synthRef.current.cancel();
      }
    };
  }, []);

  // Speak current question when TTS is enabled
  useEffect(() => {
    if (ttsEnabled && quizStarted && questions[currentQuestion]) {
      speakText(questions[currentQuestion].question);
    }
  }, [currentQuestion, ttsEnabled, quizStarted]);

  const speakText = (text) => {
    if (!synthRef.current || !ttsEnabled) return;
    synthRef.current.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = quizData?.language === 'hindi' ? 'hi-IN' : quizData?.language === 'telugu' ? 'te-IN' : 'en-US';
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    synthRef.current.speak(utterance);
  };

  const toggleTts = () => {
    if (ttsEnabled) {
      synthRef.current.cancel();
      setIsSpeaking(false);
      setTtsEnabled(false);
    } else {
      setTtsEnabled(true);
      if (quizStarted && questions[currentQuestion]) {
        speakText(questions[currentQuestion].question);
      }
    }
  };

  // Track time when navigating away from question
  const recordQuestionTime = useCallback((qIndex) => {
    const elapsed = Math.round((Date.now() - questionStartRef.current) / 1000);
    setQuestionTimes((prev) => ({
      ...prev,
      [qIndex]: (prev[qIndex] || 0) + elapsed,
    }));
    questionStartRef.current = Date.now();
  }, []);

  const goToQuestion = useCallback((idx) => {
    recordQuestionTime(currentQuestion);
    setCurrentQuestion(idx);
  }, [currentQuestion, recordQuestionTime]);

  const handleAnswer = useCallback((questionIndex, answer) => {
    setAnswers((prev) => ({ ...prev, [questionIndex]: answer }));
  }, []);

  const handleSubmit = useCallback(async () => {
    clearInterval(timerRef.current);
    if (synthRef.current) synthRef.current.cancel();
    recordQuestionTime(currentQuestion);
    setIsSubmitting(true);

    try {
      const formattedAnswers = questions.map((_, i) => ({
        question_index: i,
        selected_answer: answers[i] || '',
        time_spent: questionTimes[i] || 0,
      }));

      const result = await submitAnswers(quizData.quiz_id, formattedAnswers, playerName || 'Anonymous');
      onQuizComplete(result);
    } catch (err) {
      onError(err.response?.data?.detail || err.message || 'Failed to submit answers.');
    } finally {
      setIsSubmitting(false);
    }
  }, [answers, questions, questionTimes, currentQuestion, quizData, onQuizComplete, onError, recordQuestionTime, playerName]);

  // Keep the ref in sync with the latest handleSubmit
  handleSubmitRef.current = handleSubmit;

  const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  const answeredCount = Object.keys(answers).length;
  const isLastQuestion = currentQuestion === totalQuestions - 1;
  const isTimerWarning = timeLeft <= 60;

  if (!quizStarted) {
    return (
      <div className="card text-center animate-fade-in">
        <div className="py-8">
          <span className="text-6xl">🎯</span>
          <h2 className="text-2xl font-bold text-gray-800 mt-4">Ready to Test Your Knowledge?</h2>
          <p className="text-gray-600 mt-2">
            {totalQuestions} questions · {quizData.difficulty} difficulty · {formatTime(quizData.time_limit)} time limit
          </p>
          {quizData.slide_count && (
            <p className="text-sm text-gray-400 mt-1">📑 {quizData.slide_count} slides covered</p>
          )}
          {quizData.language && quizData.language !== 'english' && (
            <p className="text-sm text-indigo-500 mt-1">🌐 Language: {quizData.language}</p>
          )}
          
          {/* Player Name Input */}
          <div className="mt-6 max-w-xs mx-auto">
            <label className="block text-sm font-medium text-gray-700 mb-1">Your Name (for leaderboard)</label>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Enter your name"
              className="input-field text-center"
              maxLength={30}
            />
          </div>

          <div className="mt-6 space-y-4">
            <div className="bg-blue-50 rounded-lg p-4 text-left">
              <h3 className="font-medium text-blue-800 mb-2">📋 Quiz Rules</h3>
              <ul className="text-sm text-blue-700 space-y-1">
                <li>• Navigate between questions freely</li>
                <li>• Timer starts when you click "Start Quiz"</li>
                <li>• Unanswered questions count as incorrect</li>
                <li>• Questions are mapped to presentation slides</li>
                <li>• You can enable Text-to-Speech for questions</li>
              </ul>
            </div>
            <button onClick={() => setQuizStarted(true)} className="btn-primary text-lg py-3 px-12">
              🚀 Start Quiz
            </button>
          </div>
        </div>
      </div>
    );
  }

  const q = questions[currentQuestion];
  const progress = ((currentQuestion + 1) / totalQuestions) * 100;

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-medium text-gray-600">
            Question {currentQuestion + 1} / {totalQuestions}
            <span className="text-xs text-gray-400 ml-2">({answeredCount} answered)</span>
          </span>
          <div className="flex items-center space-x-3">
            {/* TTS Toggle */}
            <button
              onClick={toggleTts}
              className={`text-sm px-3 py-1 rounded-full border transition-all ${
                ttsEnabled 
                  ? 'bg-purple-100 border-purple-400 text-purple-700' 
                  : 'bg-gray-100 border-gray-300 text-gray-500 hover:bg-gray-200'
              }`}
              title={ttsEnabled ? 'Disable Text-to-Speech' : 'Enable Text-to-Speech'}
            >
              {isSpeaking ? '🔊' : ttsEnabled ? '🔈' : '🔇'}
            </button>
            <div className={`text-lg font-bold ${isTimerWarning ? 'text-red-500 animate-pulse' : 'text-gray-700'}`}>
              ⏱ {formatTime(timeLeft)}
            </div>
          </div>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
          <div className="bg-primary-600 h-2.5 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {/* Question */}
      <div className="card animate-slide-up" key={currentQuestion}>
        {/* Metadata badges */}
        <div className="flex items-center space-x-2 mb-3">
          {q?.slide_ref && (
            <span className="text-xs px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded-full border border-indigo-200">
              📑 {q.slide_ref}
            </span>
          )}
          {q?.bloom_level && (
            <span className={`text-xs px-2 py-0.5 rounded-full border ${BLOOM_COLORS[q.bloom_level] || 'bg-gray-100 text-gray-600'}`}>
              🧠 {q.bloom_level}
            </span>
          )}
          {/* Re-read button */}
          {ttsEnabled && (
            <button
              onClick={() => speakText(q.question)}
              className="text-xs px-2 py-0.5 bg-purple-50 text-purple-600 rounded-full border border-purple-200 hover:bg-purple-100"
            >
              🔁 Re-read
            </button>
          )}
        </div>

        <div className="flex items-start space-x-3 mb-6">
          <span className="flex-shrink-0 w-8 h-8 bg-primary-100 text-primary-700 rounded-full flex items-center justify-center text-sm font-bold">
            {currentQuestion + 1}
          </span>
          <h3 className="text-lg font-medium text-gray-800 leading-relaxed">{q?.question}</h3>
        </div>

        <div className="space-y-3">
          {q?.options.map((option, index) => {
            const isSelected = answers[currentQuestion] === option;
            const letter = String.fromCharCode(65 + index);
            return (
              <button
                key={index}
                onClick={() => handleAnswer(currentQuestion, option)}
                className={`w-full text-left p-4 rounded-lg border-2 transition-all duration-200 flex items-center space-x-3
                  ${isSelected ? 'border-primary-500 bg-primary-50 shadow-md' : 'border-gray-200 hover:border-primary-300 hover:bg-gray-50'}`}
              >
                <span className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold
                  ${isSelected ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
                  {letter}
                </span>
                <span className={`flex-1 ${isSelected ? 'text-primary-800' : 'text-gray-700'}`}>{option}</span>
                {isSelected && <span className="text-primary-600">✓</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => goToQuestion(Math.max(0, currentQuestion - 1))}
          disabled={currentQuestion === 0}
          className="btn-secondary flex items-center space-x-1"
        >
          <span>←</span><span>Previous</span>
        </button>

        <div className="text-sm text-gray-500">{answeredCount}/{totalQuestions} answered</div>

        {isLastQuestion ? (
          <button onClick={handleSubmit} disabled={isSubmitting} className="btn-primary flex items-center space-x-1">
            {isSubmitting ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                <span>Submitting...</span>
              </>
            ) : (
              <><span>Submit</span><span>→</span></>
            )}
          </button>
        ) : (
          <button onClick={() => goToQuestion(Math.min(totalQuestions - 1, currentQuestion + 1))} className="btn-primary flex items-center space-x-1">
            <span>Next</span><span>→</span>
          </button>
        )}
      </div>

      {/* Dot navigation */}
      <div className="flex justify-center space-x-1.5 mt-4">
        {questions.map((_, index) => (
          <button
            key={index}
            onClick={() => goToQuestion(index)}
            className={`w-3 h-3 rounded-full transition-all duration-200 ${
              index === currentQuestion ? 'bg-primary-600 scale-125' : answers[index] ? 'bg-green-500' : 'bg-gray-300 hover:bg-gray-400'
            }`}
            title={`Question ${index + 1}${answers[index] ? ' (answered)' : ''}`}
          />
        ))}
      </div>
    </div>
  );
}

export default Quiz;