import React, { useState, useEffect } from 'react';
import Analytics from './Analytics';
import { generateSummary, generateWeakTopicsSummary, getLeaderboard } from '../api';

const BLOOM_COLORS = {
  Remember: 'bg-gray-100 text-gray-600',
  Understand: 'bg-blue-100 text-blue-700',
  Apply: 'bg-green-100 text-green-700',
  Analyze: 'bg-yellow-100 text-yellow-700',
  Evaluate: 'bg-orange-100 text-orange-700',
  Create: 'bg-purple-100 text-purple-700',
};

function Results({ results, onRestart, onRetry }) {
  const [tab, setTab] = useState('results'); // 'results' | 'analytics' | 'summary' | 'leaderboard'
  const [expandedIndex, setExpandedIndex] = useState(null);
  const [summary, setSummary] = useState(null);
  const [weakSummary, setWeakSummary] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [loadingWeakSummary, setLoadingWeakSummary] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadLeaderboard();
  }, []);

  const loadLeaderboard = async () => {
    try {
      const data = await getLeaderboard(10);
      setLeaderboard(data.leaderboard || []);
    } catch (err) {
      // Silently fail - leaderboard is non-critical
    }
  };

  const handleGenerateSummary = async () => {
    if (!results?.quiz_id) return;
    setLoadingSummary(true);
    try {
      const data = await generateSummary(results.quiz_id);
      setSummary(data.summary);
      setTab('summary');
    } catch (err) {
      // Error handled silently
    } finally {
      setLoadingSummary(false);
    }
  };

  const handleGenerateWeakSummary = async () => {
    if (!results?.quiz_id || !results?.wrong_questions?.length) return;
    setLoadingWeakSummary(true);
    try {
      const data = await generateWeakTopicsSummary(results.quiz_id, results.wrong_questions);
      setWeakSummary(data.weak_summary);
      setTab('summary');
    } catch (err) {
      // Error handled silently
    } finally {
      setLoadingWeakSummary(false);
    }
  };

  const handleCopyShareLink = () => {
    if (results?.share_link) {
      const fullUrl = `${window.location.origin}/?share=${results.share_link}`;
      navigator.clipboard.writeText(fullUrl).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    }
  };

  if (!results) {
    return (
      <div className="card text-center py-12">
        <p className="text-gray-500">No results to display.</p>
        <button onClick={onRestart} className="btn-primary mt-4">Start Over</button>
      </div>
    );
  }

  const { score, results: questionResults, analytics, adaptive_difficulty, can_retry, points, share_link, player_name, wrong_questions } = results;
  const percentage = score?.percentage || 0;
  const correct = score?.correct || 0;
  const incorrect = score?.incorrect || 0;
  const total = score?.total || 0;

  const getGradeInfo = (pct) => {
    if (pct >= 90) return { grade: 'A+', label: 'Excellent!', color: 'text-green-600', bg: 'bg-green-50', icon: '🏆' };
    if (pct >= 80) return { grade: 'A', label: 'Great Job!', color: 'text-green-600', bg: 'bg-green-50', icon: '🌟' };
    if (pct >= 70) return { grade: 'B', label: 'Good Work!', color: 'text-blue-600', bg: 'bg-blue-50', icon: '👍' };
    if (pct >= 60) return { grade: 'C', label: 'Not Bad', color: 'text-yellow-600', bg: 'bg-yellow-50', icon: '💪' };
    if (pct >= 50) return { grade: 'D', label: 'Keep Trying', color: 'text-orange-600', bg: 'bg-orange-50', icon: '📚' };
    return { grade: 'F', label: 'Need Improvement', color: 'text-red-600', bg: 'bg-red-50', icon: '🎯' };
  };

  const gradeInfo = getGradeInfo(percentage);

  const handleExportPDF = () => window.print();

  const tabs = [
    { key: 'results', label: '📝 Detailed Results' },
    { key: 'analytics', label: '📊 Analytics' },
    { key: 'summary', label: '📖 AI Summary' },
    { key: 'leaderboard', label: '🏆 Leaderboard' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Score Summary */}
      <div className={`card ${gradeInfo.bg} border-0`}>
        <div className="text-center py-4">
          <span className="text-5xl">{gradeInfo.icon}</span>
          <h2 className={`text-2xl font-bold ${gradeInfo.color} mt-2`}>{gradeInfo.label}</h2>
          <p className="text-gray-600 mt-1">Grade: <strong>{gradeInfo.grade}</strong></p>
          <p className="text-4xl font-bold mt-2" style={{ color: percentage >= 70 ? '#22c55e' : percentage >= 40 ? '#eab308' : '#ef4444' }}>
            {percentage}%
          </p>
          {player_name && player_name !== 'Anonymous' && (
            <p className="text-sm text-gray-500 mt-1">Player: {player_name}</p>
          )}
        </div>
        <div className="grid grid-cols-3 gap-4 mt-2">
          <div className="text-center p-3 bg-white rounded-lg shadow-sm">
            <p className="text-2xl font-bold text-green-600">{correct}</p>
            <p className="text-xs text-gray-500">Correct</p>
          </div>
          <div className="text-center p-3 bg-white rounded-lg shadow-sm">
            <p className="text-2xl font-bold text-red-600">{incorrect}</p>
            <p className="text-xs text-gray-500">Incorrect</p>
          </div>
          <div className="text-center p-3 bg-white rounded-lg shadow-sm">
            <p className="text-2xl font-bold text-gray-600">{total}</p>
            <p className="text-xs text-gray-500">Total</p>
          </div>
        </div>

        {/* Gamification: Points & Badges */}
        {points && (
          <div className="mt-4 p-4 bg-gradient-to-r from-yellow-50 to-orange-50 rounded-lg border border-yellow-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-yellow-800">⭐ Points Earned</p>
                <p className="text-2xl font-bold text-yellow-600">{points.total_points}</p>
                <p className="text-xs text-yellow-600">
                  Base: {points.base_points} + Accuracy: {points.accuracy_bonus} + Speed: {points.time_bonus}
                </p>
              </div>
              {points.badges && points.badges.length > 0 && (
                <div className="text-right">
                  <p className="text-sm font-semibold text-yellow-800 mb-1">🏅 Badges</p>
                  <div className="flex flex-wrap gap-1 justify-end">
                    {points.badges.map((badge, i) => (
                      <span key={i} className="text-xs px-2 py-1 bg-white rounded-full border border-yellow-300 shadow-sm">
                        {badge}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {adaptive_difficulty && (
          <p className="text-center text-sm text-gray-600 mt-3">
            📈 Recommended next difficulty: <strong>{adaptive_difficulty}</strong>
          </p>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              tab === t.key ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'analytics' && (
        <Analytics analytics={analytics} score={score} />
      )}

      {tab === 'summary' && (
        <div className="card">
          <h3 className="font-semibold text-gray-800 mb-4">📖 AI-Generated Study Notes</h3>
          
          <div className="space-y-3 mb-4">
            <button
              onClick={handleGenerateSummary}
              disabled={loadingSummary}
              className="btn-primary w-full flex items-center justify-center space-x-2"
            >
              {loadingSummary ? (
                <>
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  <span>Generating Summary...</span>
                </>
              ) : (
                <span>📝 Generate PPT Summary</span>
              )}
            </button>

            {wrong_questions && wrong_questions.length > 0 && (
              <button
                onClick={handleGenerateWeakSummary}
                disabled={loadingWeakSummary}
                className="btn-secondary w-full flex items-center justify-center space-x-2"
              >
                {loadingWeakSummary ? (
                  <>
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    <span>Generating Weak Topics Summary...</span>
                  </>
                ) : (
                  <span>🎯 Generate Weak Topics Summary</span>
                )}
              </button>
            )}
          </div>

          {/* Display Summary */}
          {summary && (
            <div className="space-y-4 mt-4 border-t pt-4">
              <div>
                <h4 className="font-medium text-gray-700 mb-1">📋 Overview</h4>
                <p className="text-sm text-gray-600">{summary.overview}</p>
              </div>
              {summary.key_topics && summary.key_topics.length > 0 && (
                <div>
                  <h4 className="font-medium text-gray-700 mb-1">📌 Key Topics</h4>
                  <ul className="list-disc list-inside text-sm text-gray-600 space-y-1">
                    {summary.key_topics.map((topic, i) => (
                      <li key={i}>{topic}</li>
                    ))}
                  </ul>
                </div>
              )}
              {summary.important_concepts && summary.important_concepts.length > 0 && (
                <div>
                  <h4 className="font-medium text-gray-700 mb-1">💡 Important Concepts</h4>
                  {summary.important_concepts.map((concept, i) => (
                    <div key={i} className="mb-3 p-3 bg-gray-50 rounded-lg">
                      <p className="font-medium text-sm text-gray-800">{concept.topic}</p>
                      <p className="text-xs text-gray-600 mt-1">{concept.explanation}</p>
                      {concept.example && (
                        <p className="text-xs text-gray-500 mt-1 italic">Example: {concept.example}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {summary.key_takeaways && summary.key_takeaways.length > 0 && (
                <div>
                  <h4 className="font-medium text-gray-700 mb-1">🎯 Key Takeaways</h4>
                  <ul className="list-disc list-inside text-sm text-gray-600 space-y-1">
                    {summary.key_takeaways.map((takeaway, i) => (
                      <li key={i}>{takeaway}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Display Weak Topics Summary */}
          {weakSummary && (
            <div className="space-y-4 mt-4 border-t pt-4">
              <h4 className="font-medium text-orange-700">🎯 Weak Areas Focus</h4>
              {weakSummary.weak_areas && weakSummary.weak_areas.map((area, i) => (
                <div key={i} className="p-3 bg-orange-50 rounded-lg">
                  <p className="font-medium text-sm text-orange-800">{area.topic}</p>
                  <p className="text-xs text-orange-700 mt-1">{area.explanation}</p>
                  {area.why_confusing && (
                    <p className="text-xs text-orange-600 mt-1">🤔 Why confusing: {area.why_confusing}</p>
                  )}
                  {area.tip_to_remember && (
                    <p className="text-xs text-green-700 mt-1">💡 Tip: {area.tip_to_remember}</p>
                  )}
                </div>
              ))}
              {weakSummary.overall_advice && (
                <div className="p-3 bg-blue-50 rounded-lg">
                  <p className="text-sm text-blue-800">{weakSummary.overall_advice}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'leaderboard' && (
        <div className="card">
          <h3 className="font-semibold text-gray-800 mb-4">🏆 Leaderboard</h3>
          {leaderboard.length === 0 ? (
            <p className="text-gray-500 text-center py-4">No entries yet. Be the first to play!</p>
          ) : (
            <div className="space-y-2">
              {leaderboard.map((entry, index) => (
                <div
                  key={index}
                  className={`flex items-center p-3 rounded-lg ${
                    index === 0 ? 'bg-yellow-50 border border-yellow-200' :
                    index === 1 ? 'bg-gray-50 border border-gray-200' :
                    index === 2 ? 'bg-orange-50 border border-orange-200' :
                    'bg-white border border-gray-100'
                  }`}
                >
                  <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold mr-3 ${
                    index === 0 ? 'bg-yellow-400 text-yellow-900' :
                    index === 1 ? 'bg-gray-300 text-gray-700' :
                    index === 2 ? 'bg-orange-300 text-orange-900' :
                    'bg-gray-100 text-gray-600'
                  }`}>
                    {index + 1}
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-800">{entry.player_name}</p>
                    <p className="text-xs text-gray-500">{entry.quiz_title}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-yellow-600">{entry.points} pts</p>
                    <p className="text-xs text-gray-500">{entry.score}%</p>
                  </div>
                  {entry.badges && entry.badges.length > 0 && (
                    <div className="ml-2 flex flex-wrap gap-1 max-w-[100px]">
                      {entry.badges.slice(0, 2).map((badge, i) => (
                        <span key={i} className="text-xs">{badge.split(' ')[0]}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'results' && (
        <div className="card">
          <div className="space-y-3">
            {questionResults?.map((result, index) => (
              <div key={index} className="border border-gray-200 rounded-lg overflow-hidden">
                <button
                  onClick={() => setExpandedIndex(expandedIndex === index ? null : index)}
                  className={`w-full p-4 flex items-center space-x-3 text-left transition-colors duration-200
                    ${result.is_correct ? 'hover:bg-green-50' : 'hover:bg-red-50'}
                    ${expandedIndex === index ? (result.is_correct ? 'bg-green-50' : 'bg-red-50') : ''}`}
                >
                  <span className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white
                    ${result.is_correct ? 'bg-green-500' : 'bg-red-500'}`}>
                    {result.is_correct ? '✓' : '✕'}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <p className="text-sm font-medium text-gray-800">Q{result.question_index + 1}</p>
                      {result.slide_ref && (
                        <span className="text-xs px-1.5 py-0.5 bg-indigo-50 text-indigo-600 rounded border border-indigo-100">
                          {result.slide_ref}
                        </span>
                      )}
                      {result.bloom_level && (
                        <span className={`text-xs px-1.5 py-0.5 rounded border ${BLOOM_COLORS[result.bloom_level] || 'bg-gray-100 text-gray-600'}`}>
                          {result.bloom_level}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5 truncate">{result.question}</p>
                  </div>
                  <span className={`text-sm ${expandedIndex === index ? 'rotate-180' : ''} transition-transform`}>▼</span>
                </button>

                {expandedIndex === index && (
                  <div className="p-4 border-t border-gray-200 bg-white animate-slide-up">
                    <p className="text-gray-800 mb-3">{result.question}</p>
                    <div className="space-y-2">
                      {result.options.map((option, optIndex) => {
                        const isCorrectAnswer = option === result.correct_answer;
                        const isSelected = option === result.selected_answer;
                        let style = 'bg-gray-50 border-gray-200 text-gray-700';
                        let badge = null;
                        if (isCorrectAnswer) {
                          style = 'bg-green-50 border-green-500 text-green-800';
                          badge = <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-green-200 text-green-800">✓ Correct</span>;
                        } else if (isSelected) {
                          style = 'bg-red-50 border-red-500 text-red-800';
                          badge = <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-200 text-red-800">✕ Your Answer</span>;
                        }
                        return (
                          <div key={optIndex} className={`p-3 rounded-lg border-2 ${style}`}>
                            <div className="flex items-center justify-between">
                              <span className="font-medium">{String.fromCharCode(65 + optIndex)}. {option}</span>
                              {badge}
                            </div>
                            {result.option_explanations?.[optIndex] && (
                              <p className="text-xs mt-1 opacity-75">{result.option_explanations[optIndex]}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {result.time_spent > 0 && (
                      <p className="text-xs text-gray-400 mt-2">⏱ Time spent: {result.time_spent}s</p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap justify-center gap-3 print:hidden">
        {can_retry && onRetry && (
          <button onClick={onRetry} className="btn-secondary flex items-center space-x-2">
            <span>🔁</span><span>Retry Wrong Questions</span>
          </button>
        )}
        {share_link && (
          <button onClick={handleCopyShareLink} className="btn-secondary flex items-center space-x-2">
            <span>{copied ? '✅' : '🔗'}</span>
            <span>{copied ? 'Copied!' : 'Share Results'}</span>
          </button>
        )}
        <button onClick={handleExportPDF} className="btn-secondary flex items-center space-x-2">
          <span>📄</span><span>Export PDF</span>
        </button>
        <button onClick={onRestart} className="btn-primary flex items-center space-x-2">
          <span>🔄</span><span>New Quiz</span>
        </button>
      </div>
    </div>
  );
}

export default Results;