import React from 'react';

function BarRow({ label, correct, total, color = 'bg-primary-500' }) {
  const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
  return (
    <div className="mb-3">
      <div className="flex justify-between text-sm mb-1">
        <span className="text-gray-700 truncate max-w-[60%]" title={label}>{label}</span>
        <span className="text-gray-500 text-xs">{correct}/{total} · {pct}%</span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-3">
        <div
          className={`${pct >= 70 ? 'bg-green-500' : pct >= 40 ? 'bg-yellow-500' : 'bg-red-400'} h-3 rounded-full transition-all duration-700`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function Analytics({ analytics, score }) {
  if (!analytics) return null;

  const { topic_breakdown, bloom_breakdown, avg_time_per_question, total_time, weak_topics } = analytics;

  const formatTime = (s) => {
    if (!s) return '0s';
    if (s < 60) return `${s}s`;
    return `${Math.floor(s / 60)}m ${s % 60}s`;
  };

  return (
    <div className="space-y-6">
      {/* Summary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard icon="✅" label="Correct" value={score.correct} color="text-green-600" />
        <StatCard icon="❌" label="Incorrect" value={score.incorrect} color="text-red-500" />
        <StatCard icon="⏱" label="Avg/Question" value={formatTime(avg_time_per_question)} color="text-blue-600" />
        <StatCard icon="🕐" label="Total Time" value={formatTime(total_time)} color="text-purple-600" />
      </div>

      {/* Weak topics alert */}
      {weak_topics && weak_topics.length > 0 && (
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
          <h4 className="font-semibold text-orange-800 mb-1">⚠️ Weak Areas</h4>
          <p className="text-sm text-orange-700">
            You scored below 50% on: <strong>{weak_topics.join(', ')}</strong>
          </p>
          <p className="text-xs text-orange-600 mt-1">Try the Retry Quiz to practice these topics!</p>
        </div>
      )}

      {/* Topic breakdown */}
      {topic_breakdown && Object.keys(topic_breakdown).length > 0 && (
        <div className="card">
          <h4 className="font-semibold text-gray-800 mb-4">📑 Performance by Slide</h4>
          {Object.entries(topic_breakdown).map(([slide, data]) => (
            <BarRow key={slide} label={slide} correct={data.correct} total={data.total} />
          ))}
        </div>
      )}

      {/* Bloom's breakdown */}
      {bloom_breakdown && Object.keys(bloom_breakdown).length > 0 && (
        <div className="card">
          <h4 className="font-semibold text-gray-800 mb-4">🧠 Performance by Bloom's Level</h4>
          {Object.entries(bloom_breakdown).map(([level, data]) => (
            <BarRow key={level} label={level} correct={data.correct} total={data.total} />
          ))}
        </div>
      )}

      {/* Pie-like donut for correct/incorrect */}
      <div className="card">
        <h4 className="font-semibold text-gray-800 mb-4">🎯 Overall Result</h4>
        <div className="flex items-center justify-center space-x-8">
          <DonutChart percentage={score.percentage} />
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full bg-green-500" />
              <span className="text-sm text-gray-700">Correct: {score.correct}</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full bg-red-400" />
              <span className="text-sm text-gray-700">Incorrect: {score.incorrect}</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full bg-gray-200" />
              <span className="text-sm text-gray-700">Total: {score.total}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color }) {
  return (
    <div className="card text-center py-3">
      <span className="text-2xl">{icon}</span>
      <p className={`text-xl font-bold mt-1 ${color}`}>{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </div>
  );
}

function DonutChart({ percentage }) {
  const radius = 50;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (percentage / 100) * circ;
  const color = percentage >= 70 ? '#22c55e' : percentage >= 40 ? '#eab308' : '#ef4444';

  return (
    <div className="relative">
      <svg width="130" height="130" className="-rotate-90">
        <circle cx="65" cy="65" r={radius} stroke="#e5e7eb" strokeWidth="12" fill="none" />
        <circle
          cx="65" cy="65" r={radius}
          stroke={color} strokeWidth="12" fill="none"
          strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-1000"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-2xl font-bold" style={{ color }}>{percentage}%</span>
      </div>
    </div>
  );
}

export default Analytics;
