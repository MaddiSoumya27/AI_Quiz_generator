import React, { useState, useRef, useCallback } from 'react';
import { uploadPPT } from '../api';

const LANGUAGES = [
  { code: 'english', label: 'English', flag: '🇬🇧' },
  { code: 'hindi', label: 'हिन्दी (Hindi)', flag: '🇮🇳' },
  { code: 'telugu', label: 'తెలుగు (Telugu)', flag: '🇮🇳' },
];

/**
 * Upload component - handles file upload and quiz configuration.
 * Combines file upload with quiz configuration in one step.
 */
function Upload({ onUploadComplete, onError, loading, setLoading }) {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [numQuestions, setNumQuestions] = useState(10);
  const [difficulty, setDifficulty] = useState('Medium');
  const [language, setLanguage] = useState('english');
  const [generating, setGenerating] = useState(false);
  const inputRef = useRef(null);

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      validateAndSetFile(files[0]);
    }
  }, []);

  const handleFileSelect = useCallback((e) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      validateAndSetFile(files[0]);
    }
  }, []);

  const validateAndSetFile = (file) => {
    const validTypes = [
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ];
    const ext = file.name.toLowerCase().split('.').pop();
    if (ext !== 'ppt' && ext !== 'pptx') {
      onError('Invalid file format. Please upload a .ppt or .pptx file.');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      onError('File is too large. Maximum size is 50MB.');
      return;
    }
    setSelectedFile(file);
  };

  const handleGenerate = async () => {
    if (!selectedFile) {
      onError('Please select a PowerPoint file first.');
      return;
    }

    setLoading(true);
    setGenerating(true);

    try {
      const data = await uploadPPT(selectedFile, numQuestions, difficulty, language);
      onUploadComplete(data);
    } catch (err) {
      const errorMsg = err.response?.data?.detail || err.message || 'Failed to generate quiz. Please try again.';
      onError(errorMsg);
    } finally {
      setLoading(false);
      setGenerating(false);
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <div className="space-y-6">
      {/* File Upload Area */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-800 mb-4">📄 Upload PowerPoint</h2>
        
        <div
          className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200 cursor-pointer
            ${dragActive 
              ? 'border-primary-500 bg-primary-50' 
              : selectedFile 
                ? 'border-green-400 bg-green-50' 
                : 'border-gray-300 hover:border-primary-400 hover:bg-gray-50'
            }`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".ppt,.pptx"
            onChange={handleFileSelect}
            className="hidden"
          />

          {selectedFile ? (
            <div className="space-y-2">
              <span className="text-4xl">📊</span>
              <p className="font-medium text-green-700">{selectedFile.name}</p>
              <p className="text-sm text-gray-500">{formatFileSize(selectedFile.size)}</p>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedFile(null);
                }}
                className="text-sm text-red-500 hover:text-red-700 underline"
              >
                Remove file
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <span className="text-4xl">📁</span>
              <p className="font-medium text-gray-700">
                {dragActive ? 'Drop your file here' : 'Drag & drop or click to browse'}
              </p>
              <p className="text-sm text-gray-500">
                Supports .ppt and .pptx files (max 50MB)
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Quiz Configuration */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-800 mb-4">⚙️ Quiz Configuration</h2>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {/* Number of Questions */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Number of Questions
            </label>
            <div className="flex items-center space-x-3">
              <input
                type="range"
                min="5"
                max="30"
                value={numQuestions}
                onChange={(e) => setNumQuestions(parseInt(e.target.value))}
                className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-primary-600"
              />
              <span className="text-lg font-bold text-primary-600 min-w-[3ch] text-center">
                {numQuestions}
              </span>
            </div>
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>5</span>
              <span>30</span>
            </div>
          </div>

          {/* Language Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              🌐 Language
            </label>
            <div className="flex space-x-2">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => setLanguage(lang.code)}
                  className={`flex-1 py-2 px-2 rounded-lg text-xs font-medium transition-all duration-200 ${
                    language === lang.code
                      ? 'bg-indigo-100 text-indigo-700 border-2 border-indigo-500'
                      : 'bg-gray-100 text-gray-600 border-2 border-transparent hover:bg-gray-200'
                  }`}
                >
                  {lang.flag} {lang.label.split('(')[0].trim()}
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty */}
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Difficulty Level
            </label>
            <div className="flex space-x-2">
              {['Simple', 'Medium', 'Complex'].map((level) => (
                <button
                  key={level}
                  onClick={() => setDifficulty(level)}
                  className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                    difficulty === level
                      ? level === 'Simple'
                        ? 'bg-green-100 text-green-700 border-2 border-green-500'
                        : level === 'Medium'
                        ? 'bg-yellow-100 text-yellow-700 border-2 border-yellow-500'
                        : 'bg-red-100 text-red-700 border-2 border-red-500'
                      : 'bg-gray-100 text-gray-600 border-2 border-transparent hover:bg-gray-200'
                  }`}
                >
                  {level === 'Simple' ? '🟢 ' : level === 'Medium' ? '🟡 ' : '🔴 '}
                  {level}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Generate Button */}
      <button
        onClick={handleGenerate}
        disabled={!selectedFile || loading}
        className="w-full btn-primary py-4 text-lg flex items-center justify-center space-x-2"
      >
        {generating ? (
          <>
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <span>Generating Quiz with AI...</span>
          </>
        ) : (
          <span>🚀 Generate Quiz</span>
        )}
      </button>

      {/* Loading progress */}
      {generating && (
        <div className="card bg-primary-50 border-primary-200">
          <div className="flex items-center space-x-3">
            <div className="flex-1">
              <div className="h-2 bg-primary-200 rounded-full overflow-hidden">
                <div className="h-full bg-primary-600 rounded-full animate-pulse-slow" style={{ width: '60%' }}></div>
              </div>
              <p className="text-sm text-primary-700 mt-2">
                Analyzing your PowerPoint and generating questions with AI...
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Upload;