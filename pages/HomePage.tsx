import React, { useState, useMemo, useEffect, lazy, Suspense, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import BaziForm from '../components/BaziForm';
import { UserInput, LifeDestinyResult, AgentType, AgentStatus, Gender } from '../types';
import { generateLifeAnalysis, generateParallelAnalysis, ParallelAnalysisCallbacks } from '../services/geminiService';
import { API_STATUS } from '../constants';
import { AlertCircle, Download, Printer, Trophy, Loader2, BookOpen, Users, CheckCircle, Clock, Zap, RefreshCw, Eye } from 'lucide-react';
import SEO from '../components/SEO';
import SharePanel from '../components/share/SharePanel';
import PartialResultsModal from '../components/PartialResultsModal';
import BaziSavePrompt from '../components/BaziSavePrompt';
import SaveProfileDialog from '../components/SaveProfileDialog';

// Lazy load heavy components
const LifeKLineChart = lazy(() => import('../components/LifeKLineChart'));
const AnalysisResult = lazy(() => import('../components/AnalysisResult'));
const HelpGuide = lazy(() => import('../components/HelpGuide'));
const HistoryList = lazy(() => import('../components/HistoryList'));

// Loading fallback component
const LoadingFallback = () => (
  <div className="flex items-center justify-center py-12">
    <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
  </div>
);

// Agent status display component for parallel analysis
const AgentStatusBadge: React.FC<{
  agentType: AgentType;
  status: AgentStatus;
  name: string;
}> = ({ agentType, status, name }) => {
  const getStatusIcon = () => {
    switch (status.status) {
      case 'pending':
        return <Clock className="w-3 h-3 text-gray-400" />;
      case 'running':
        return <Loader2 className="w-3 h-3 text-blue-500 animate-spin" />;
      case 'completed':
        return <CheckCircle className="w-3 h-3 text-green-500" />;
      case 'failed':
        return <AlertCircle className="w-3 h-3 text-red-500" />;
      default:
        return <Clock className="w-3 h-3 text-gray-400" />;
    }
  };

  const getBgColor = () => {
    switch (status.status) {
      case 'pending':
        return 'bg-gray-100';
      case 'running':
        return 'bg-blue-50 border-blue-200';
      case 'completed':
        return 'bg-green-50 border-green-200';
      case 'failed':
        return 'bg-red-50 border-red-200';
      default:
        return 'bg-gray-100';
    }
  };

  return (
    <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium border ${getBgColor()}`}>
      {getStatusIcon()}
      <span>{name}</span>
      {status.elapsed && <span className="text-gray-400">({status.elapsed})</span>}
    </div>
  );
};

// Parallel analysis progress component
const ParallelAnalysisProgress: React.FC<{
  agentStatuses: Record<AgentType, AgentStatus>;
  progressMessage: string;
  fromCache: boolean;
  onShowPartialResults?: () => void;
}> = ({ agentStatuses, progressMessage, fromCache, onShowPartialResults }) => {
  const agentNames: Record<AgentType, string> = {
    core: '核心命理',
    kline: 'K线数据',
    career: '事业财富',
    marriage: '婚姻健康',
    crypto: '币圈分析',
  };

  const completedCount = Object.values(agentStatuses).filter(s => s.status === 'completed').length;
  const totalAgents = Object.keys(agentStatuses).length;
  const hasCompletedAgents = completedCount > 0;
  const isKlineStillRunning = agentStatuses.kline.status === 'running' || agentStatuses.kline.status === 'pending';

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="bg-white p-6 rounded-2xl shadow-lg border border-gray-100">
        {/* Header */}
        <div className="flex items-center justify-center gap-2 mb-4">
          <Zap className="w-5 h-5 text-indigo-600" />
          <h3 className="text-lg font-bold text-gray-800">5个专业Agent并行分析中</h3>
        </div>

        {/* Progress bar */}
        <div className="mb-4">
          <div className="flex justify-between text-sm text-gray-500 mb-1">
            <span>分析进度</span>
            <span>{completedCount}/{totalAgents} 完成</span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
              style={{ width: `${(completedCount / totalAgents) * 100}%` }}
            />
          </div>
        </div>

        {/* Agent badges */}
        <div className="flex flex-wrap justify-center gap-2 mb-4">
          {(Object.keys(agentStatuses) as AgentType[]).map(type => (
            <AgentStatusBadge
              key={type}
              agentType={type}
              status={agentStatuses[type]}
              name={agentNames[type]}
            />
          ))}
        </div>

        {/* Partial results button */}
        {hasCompletedAgents && isKlineStillRunning && onShowPartialResults && (
          <div className="mb-4">
            <button
              onClick={onShowPartialResults}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-lg hover:from-green-600 hover:to-emerald-600 transition-all font-medium shadow-sm"
            >
              <Eye className="w-4 h-4" />
              <span>查看已有结果 ({completedCount}个模块已完成)</span>
            </button>
            <p className="text-xs text-gray-500 text-center mt-2">
              K线数据仍在生成中，您可以先查看其他已完成的分析结果
            </p>
          </div>
        )}

        {/* Progress message */}
        {progressMessage && (
          <div className="text-center text-sm text-gray-600 bg-gray-50 rounded-lg p-2">
            {progressMessage}
          </div>
        )}

        {/* Cache hit indicator */}
        {fromCache && (
          <div className="mt-3 text-center">
            <span className="px-3 py-1 bg-green-100 text-green-700 text-xs font-bold rounded-full">
              ✓ 命中缓存 - 一致性保证
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

// Local history storage
const HISTORY_STORAGE_KEY = 'lifekline_history';
const MAX_LOCAL_HISTORY = 10;
const PROFILES_STORAGE_KEY = 'lifekline_profiles';
const MAX_PROFILES = 10;

// Profile interface
interface UserProfile extends UserInput {
  id: string;
  isDefault: boolean;
  createdAt: string;
}

const saveLocalHistory = (input: UserInput, result: LifeDestinyResult) => {
  try {
    const data = localStorage.getItem(HISTORY_STORAGE_KEY);
    const history = data ? JSON.parse(data) : [];
    const newItem = {
      id: `local_${Date.now()}`,
      createdAt: new Date().toISOString(),
      cost: 0,
      input,
      result,
    };
    const updated = [newItem, ...history].slice(0, MAX_LOCAL_HISTORY);
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Failed to save history:', e);
  }
};

// Load existing profiles from localStorage
const loadProfiles = (): UserProfile[] => {
  try {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(PROFILES_STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    }
  } catch (e) {
    console.error('Failed to load profiles:', e);
  }
  return [];
};

// Save profile to localStorage
const saveProfile = (profileData: {
  name: string;
  gender: Gender;
  birthYear: string;
  yearPillar: string;
  monthPillar: string;
  dayPillar: string;
  hourPillar: string;
  startAge?: string;
  firstDaYun?: string;
}): UserProfile | null => {
  try {
    const profiles = loadProfiles();

    // Check limit
    if (profiles.length >= MAX_PROFILES) {
      throw new Error('档案数量已达上限(10个)，请先删除其他档案');
    }

    const newProfile: UserProfile = {
      id: `profile_${Date.now()}`,
      name: profileData.name,
      gender: profileData.gender,
      birthYear: profileData.birthYear,
      birthPlace: '',
      yearPillar: profileData.yearPillar,
      monthPillar: profileData.monthPillar,
      dayPillar: profileData.dayPillar,
      hourPillar: profileData.hourPillar,
      startAge: profileData.startAge || '',
      firstDaYun: profileData.firstDaYun || '',
      modelName: '',
      apiBaseUrl: '',
      apiKey: '',
      useCustomApi: false,
      isDefault: profiles.length === 0, // First profile is default
      createdAt: new Date().toISOString(),
    };

    const updated = [...profiles, newProfile];
    localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(updated));

    // Also set as current profile
    localStorage.setItem('lifekline_current_profile', JSON.stringify({
      id: newProfile.id,
      name: newProfile.name,
      gender: newProfile.gender,
      yearPillar: newProfile.yearPillar,
      monthPillar: newProfile.monthPillar,
      dayPillar: newProfile.dayPillar,
      hourPillar: newProfile.hourPillar,
    }));

    return newProfile;
  } catch (e) {
    console.error('Failed to save profile:', e);
    throw e;
  }
};

interface HomePageProps {
  isLoggedIn: boolean;
  isGuest: boolean;
  setIsGuest: (value: boolean) => void;
  setIsLoggedIn: (value: boolean) => void;
  setUserInfo: (info: { email: string; points: number } | null) => void;
  openRegisterModal: () => void;
  refreshUserInfo: () => void;
}

const HomePage: React.FC<HomePageProps> = ({
  isLoggedIn,
  isGuest,
  setIsGuest,
  setIsLoggedIn,
  setUserInfo,
  openRegisterModal,
  refreshUserInfo,
}) => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LifeDestinyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>('');
  const [currentInput, setCurrentInput] = useState<UserInput | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  // Wake Lock state
  const wakeLockRef = useRef<any>(null);

  // Wake Lock functions
  const requestWakeLock = useCallback(async () => {
    try {
      if ('wakeLock' in navigator) {
        wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
        console.log('Wake Lock activated');
      }
    } catch (err) {
      console.log('Wake Lock not supported or denied:', err);
    }
  }, []);

  const releaseWakeLock = useCallback(() => {
    if (wakeLockRef.current) {
      wakeLockRef.current.release();
      wakeLockRef.current = null;
      console.log('Wake Lock released');
    }
  }, []);

  // Release wake lock on component unmount
  useEffect(() => {
    return () => {
      releaseWakeLock();
    };
  }, [releaseWakeLock]);

  // Parallel analysis state
  const [agentStatuses, setAgentStatuses] = useState<Record<AgentType, AgentStatus>>({
    core: { status: 'pending' },
    kline: { status: 'pending' },
    career: { status: 'pending' },
    marriage: { status: 'pending' },
    crypto: { status: 'pending' },
  });
  const [progressMessage, setProgressMessage] = useState<string>('');
  const [fromCache, setFromCache] = useState(false);
  const [showPartialResults, setShowPartialResults] = useState(false);

  // Save profile state
  const [showSavePrompt, setShowSavePrompt] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [savePromptDismissed, setSavePromptDismissed] = useState(false);

  // Reset agent statuses
  const resetAgentStatuses = useCallback(() => {
    setAgentStatuses({
      core: { status: 'running' },
      kline: { status: 'running' },
      career: { status: 'running' },
      marriage: { status: 'running' },
      crypto: { status: 'running' },
    });
    setProgressMessage('');
    setFromCache(false);
  }, []);

  // Load result from history
  const handleHistorySelect = (historyResult: LifeDestinyResult, historyInput: UserInput) => {
    setResult(historyResult);
    setUserName(historyInput.name || '');
    setCurrentInput(historyInput);
    setError(null);
    // Don't show save prompt for history items
    setSavePromptDismissed(true);
  };

  // Show save prompt when analysis completes
  useEffect(() => {
    if (result && currentInput && !savePromptDismissed) {
      // Check if bazi is complete and not already saved
      const isBaziComplete = currentInput.yearPillar && currentInput.monthPillar && currentInput.dayPillar && currentInput.hourPillar;
      if (isBaziComplete) {
        // Small delay to let user see the result first
        const timer = setTimeout(() => setShowSavePrompt(true), 1000);
        return () => clearTimeout(timer);
      }
    }
  }, [result, currentInput, savePromptDismissed]);

  // Handle save profile
  const handleSaveProfile = async (profileName: string) => {
    if (!currentInput) {
      throw new Error('没有可保存的八字信息');
    }

    try {
      saveProfile({
        name: profileName,
        gender: currentInput.gender,
        birthYear: currentInput.birthYear,
        yearPillar: currentInput.yearPillar,
        monthPillar: currentInput.monthPillar,
        dayPillar: currentInput.dayPillar,
        hourPillar: currentInput.hourPillar,
        startAge: currentInput.startAge,
        firstDaYun: currentInput.firstDaYun,
      });

      // Also save to server if logged in
      if (isLoggedIn) {
        try {
          await fetch('/api/profiles', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              name: profileName,
              gender: currentInput.gender === Gender.MALE ? 'male' : 'female',
              birthYear: parseInt(currentInput.birthYear, 10),
              yearPillar: currentInput.yearPillar,
              monthPillar: currentInput.monthPillar,
              dayPillar: currentInput.dayPillar,
              hourPillar: currentInput.hourPillar,
              startAge: currentInput.startAge ? parseInt(currentInput.startAge, 10) : null,
              firstDaYun: currentInput.firstDaYun || null,
            }),
          });
        } catch (apiErr) {
          console.warn('Failed to save profile to server:', apiErr);
          // Still success since local save worked
        }
      }

      // Hide prompts
      setShowSavePrompt(false);
      setSavePromptDismissed(true);
    } catch (err: any) {
      throw err;
    }
  };

  // Dismiss save prompt
  const handleDismissSavePrompt = () => {
    setShowSavePrompt(false);
    setSavePromptDismissed(true);
  };

  const handleFormSubmit = async (data: UserInput) => {
    // Check system status
    if (API_STATUS === 0) {
      setError("System is under maintenance, please try again later");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setUserName(data.name || '');
    setCurrentInput(data);
    resetAgentStatuses();

    // Reset save prompt state for new analysis
    setShowSavePrompt(false);
    setSavePromptDismissed(false);

    // Request wake lock to prevent screen sleep during analysis
    await requestWakeLock();

    // Define callbacks for parallel analysis
    const callbacks: ParallelAnalysisCallbacks = {
      onProgress: (message) => {
        setProgressMessage(message);
      },
      onAgentUpdate: (agentType, status) => {
        setAgentStatuses(prev => ({
          ...prev,
          [agentType]: status,
        }));
      },
      onCacheHit: () => {
        setFromCache(true);
      },
    };

    try {
      // Use parallel analysis API (5 agents + caching)
      const response = await generateParallelAnalysis(data, callbacks);
      setResult(response.result);
      setIsGuest(response.isGuest);
      setFromCache(response.fromCache || false);

      // Update user status
      if (response.user) {
        setIsLoggedIn(true);
        setUserInfo({ email: response.user.email, points: response.user.points });
      }

      // Save to local history
      saveLocalHistory(data, response.result);

      // If not guest, refresh user info
      if (!response.isGuest) {
        refreshUserInfo();
      }
    } catch (err: any) {
      // Fallback to legacy API if parallel fails
      console.warn('Parallel analysis failed, trying legacy API:', err.message);
      try {
        const response = await generateLifeAnalysis(data, (msg) => setProgressMessage(msg));
        setResult(response.result);
        setIsGuest(response.isGuest);

        if (response.user) {
          setIsLoggedIn(true);
          setUserInfo({ email: response.user.email, points: response.user.points });
        }

        saveLocalHistory(data, response.result);
        if (!response.isGuest) {
          refreshUserInfo();
        }
      } catch (legacyErr: any) {
        setError(legacyErr.message || "An unexpected error occurred during analysis. Please try again.");
      }
    } finally {
      setLoading(false);
      // Release wake lock when analysis completes
      releaseWakeLock();
    }
  };

  // Check if login is required (guest mode)
  const requireLogin = (action: () => void) => {
    if (isGuest && !isLoggedIn) {
      openRegisterModal();
    } else {
      action();
    }
  };

  const handlePrint = () => {
    requireLogin(() => window.print());
  };

  const handleSaveHtml = () => {
    if (!result) return;

    // Guest needs to login to save
    if (isGuest && !isLoggedIn) {
      openRegisterModal();
      return;
    }

    // Get current time
    const now = new Date();
    const timeString = now.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });

    // Get chart SVG
    const chartContainer = document.querySelector('.recharts-surface');
    const chartSvg = chartContainer ? chartContainer.outerHTML : '<div style="padding:20px;text-align:center;">Chart export failed</div>';

    // Get analysis HTML
    const analysisContainer = document.getElementById('analysis-result-container');
    const analysisHtml = analysisContainer ? analysisContainer.innerHTML : '';

    // Generate detailed table
    const tableRows = result.chartData.map(item => {
      const scoreColor = item.close >= item.open ? 'text-green-600' : 'text-red-600';
      const trendIcon = item.close >= item.open ? '▲' : '▼';
      return `
        <tr class="border-b border-gray-100 hover:bg-gray-50 transition-colors">
          <td class="p-3 border-r border-gray-100 text-center font-mono">${item.age}岁</td>
          <td class="p-3 border-r border-gray-100 text-center font-bold">${item.year} ${item.ganZhi}</td>
          <td class="p-3 border-r border-gray-100 text-center text-sm">${item.daYun || '-'}</td>
          <td class="p-3 border-r border-gray-100 text-center font-bold ${scoreColor}">
            ${item.score} <span class="text-xs">${trendIcon}</span>
          </td>
          <td class="p-3 text-sm text-gray-700 text-justify leading-relaxed">${item.reason}</td>
        </tr>
      `;
    }).join('');

    const detailedTableHtml = `
      <div class="mt-12 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div class="p-6 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
           <div class="w-1 h-5 bg-indigo-600 rounded-full"></div>
           <h3 class="text-xl font-bold text-gray-800 font-serif-sc">流年详批全表</h3>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-gray-100 text-gray-600 text-sm font-bold uppercase tracking-wider">
                <th class="p-3 border-r border-gray-200 text-center w-20">年龄</th>
                <th class="p-3 border-r border-gray-200 text-center w-28">流年</th>
                <th class="p-3 border-r border-gray-200 text-center w-28">大运</th>
                <th class="p-3 border-r border-gray-200 text-center w-20">评分</th>
                <th class="p-3">运势批断与建议</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>
        </div>
      </div>
    `;

    // Assemble complete HTML file
    const fullHtml = `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${userName || 'User'} - 人生K线命理报告</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;700&family=Inter:wght@400;600&display=swap');
    body { font-family: 'Inter', sans-serif; background-color: #f8f9fa; }
    .font-serif-sc { font-family: 'Noto Serif SC', serif; }
    svg { width: 100% !important; height: auto !important; }
  </style>
</head>
<body class="bg-gray-50 min-h-screen p-4 md:p-12">
  <div class="max-w-6xl mx-auto space-y-10">

    <!-- Header -->
    <div class="text-center border-b border-gray-200 pb-8">
      <h1 class="text-4xl font-bold font-serif-sc text-gray-900 mb-2">${userName ? userName + '的' : ''}人生K线命理报告</h1>
      <p class="text-gray-500 text-sm">生成时间：${timeString} | 来源：人生K线 lifekline.0xsakura.me</p>
    </div>

    <!-- Chart Section -->
    <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
      <div class="flex items-center gap-2 mb-6">
        <div class="w-1 h-6 bg-indigo-600 rounded-full"></div>
        <h3 class="text-xl font-bold text-gray-800 font-serif-sc">流年大运走势图</h3>
      </div>
      <div class="w-full overflow-hidden flex justify-center py-4">
        ${chartSvg}
      </div>
    </div>

    <!-- Analysis Cards -->
    <div class="space-y-8">
       ${analysisHtml}
    </div>

    <!-- Detailed Table -->
    ${detailedTableHtml}

    <!-- Footer -->
    <div class="text-center text-gray-400 text-sm py-12 border-t border-gray-200 mt-12">
      <p>&copy; ${now.getFullYear()} 人生K线项目 | 仅供娱乐与文化研究，请勿迷信</p>
    </div>

  </div>
</body>
</html>
    `;

    // Trigger download
    const blob = new Blob([fullHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${userName || 'User'}_Life_Kline_Report_${now.getTime()}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Calculate peak year
  const peakYearItem = useMemo(() => {
    if (!result || !result.chartData.length) return null;
    return result.chartData.reduce((prev, current) => (prev.high > current.high) ? prev : current);
  }, [result]);

  // Detect failed agents
  const failedAgents = useMemo(() => {
    return Object.entries(agentStatuses)
      .filter(([_, status]) => status.status === 'failed')
      .map(([type, _]) => type as AgentType);
  }, [agentStatuses]);

  const hasFailedAgents = failedAgents.length > 0;

  // Detect empty K-line data
  const hasEmptyKLine = result && (!result.chartData || result.chartData.length === 0);

  // Agent names mapping
  const agentNames: Record<AgentType, string> = {
    core: '核心命理',
    kline: 'K线数据',
    career: '事业财富',
    marriage: '婚姻健康',
    crypto: '币圈分析',
  };

  // Retry handler
  const handleRetry = useCallback(() => {
    if (currentInput) {
      handleFormSubmit(currentInput);
    }
  }, [currentInput, handleFormSubmit]);

  // Generate share URL
  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <>
      <SEO
        title="人生K线 - 洞悉命运起伏，预见人生轨迹"
        description="结合传统八字命理与金融可视化技术，将您的一生运势绘制成K线图。发现人生牛市，规避风险熊市，把握关键转折点。"
        url="/"
      />

      <div className="w-full max-w-7xl mx-auto px-4 py-8 md:py-12 flex flex-col gap-12">

        {/* If no result, show intro and form */}
        {!result && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8 animate-fade-in">
            <div className="text-center max-w-2xl flex flex-col items-center">
              <h2 className="text-4xl md:text-5xl font-serif-sc font-bold text-gray-900 mb-6">
                洞悉命运起伏 <br/>
                <span className="text-indigo-600">预见人生轨迹</span>
              </h2>
              <p className="text-gray-600 text-lg leading-relaxed mb-8">
                结合<strong>传统八字命理</strong>与<strong>金融可视化技术</strong>，
                将您的一生运势绘制成类似股票行情的K线图。
                助您发现人生牛市，规避风险熊市，把握关键转折点。
              </p>
            </div>

            {/* Main form */}
            {!loading && (
              <BaziForm onSubmit={handleFormSubmit} isLoading={loading} isLoggedIn={isLoggedIn} />
            )}

            {/* Parallel analysis progress */}
            {loading && (
              <ParallelAnalysisProgress
                agentStatuses={agentStatuses}
                progressMessage={progressMessage}
                fromCache={fromCache}
                onShowPartialResults={() => setShowPartialResults(true)}
              />
            )}

            {error && (
              <div className="flex items-center gap-2 text-red-600 bg-red-50 px-4 py-3 rounded-lg border border-red-100 max-w-md w-full animate-bounce-short">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <p className="text-sm font-bold">{error}</p>
              </div>
            )}

            {/* Quick links */}
            <div className="flex items-center gap-4 text-sm text-gray-500">
              <Link to="/knowledge" className="flex items-center gap-1 hover:text-indigo-600 transition-colors">
                <BookOpen className="w-4 h-4" />
                了解更多命理知识
              </Link>
              <span>|</span>
              <Link to="/cases" className="flex items-center gap-1 hover:text-indigo-600 transition-colors">
                <Users className="w-4 h-4" />
                查看案例库
              </Link>
            </div>

            {/* Help guide */}
            <Suspense fallback={<LoadingFallback />}>
              <HelpGuide />
            </Suspense>

            {/* History */}
            <Suspense fallback={<LoadingFallback />}>
              <HistoryList onSelect={handleHistorySelect} isLoggedIn={isLoggedIn} />
            </Suspense>
          </div>
        )}

        {/* Results View */}
        {result && (
          <div ref={resultRef} className="animate-fade-in space-y-12">

            {/* 失败提示和重试按钮 */}
            {(hasFailedAgents || hasEmptyKLine) && !loading && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-amber-800">部分分析未能完成</p>
                    <p className="text-sm text-amber-600">
                      {hasFailedAgents && `失败模块: ${failedAgents.map(a => agentNames[a]).join('、')}`}
                      {hasEmptyKLine && !hasFailedAgents && 'K线数据生成失败'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleRetry}
                  className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-all font-medium text-sm whitespace-nowrap"
                >
                  <RefreshCw className="w-4 h-4" />
                  重新计算
                </button>
              </div>
            )}

            {/* Save Profile Prompt */}
            {showSavePrompt && !loading && (
              <BaziSavePrompt
                isVisible={showSavePrompt}
                onSave={() => {
                  setShowSavePrompt(false);
                  setShowSaveDialog(true);
                }}
                onDismiss={handleDismissSavePrompt}
              />
            )}

            <div className="flex flex-col md:flex-row justify-between items-end md:items-center border-b border-gray-200 pb-4 gap-4">
               <div className="flex items-center gap-3">
                 <h2 className="text-2xl font-bold font-serif-sc text-gray-800">
                   {userName ? `${userName}的` : ''}命盘分析报告
                 </h2>
                 {fromCache && (
                   <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-bold rounded-full flex items-center gap-1">
                     <CheckCircle className="w-3 h-3" />
                     一致性结果
                   </span>
                 )}
               </div>

               <div className="flex gap-3 no-print">
                 <SharePanel
                   userName={userName}
                   resultRef={resultRef}
                   shareUrl={shareUrl}
                   onShareSuccess={(points) => {
                     // Handle share success, refresh user info if needed
                     refreshUserInfo();
                   }}
                 />
                 <button
                   onClick={handlePrint}
                   className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white border border-indigo-600 rounded-lg hover:bg-indigo-700 transition-all font-medium text-sm shadow-sm"
                 >
                   <Printer className="w-4 h-4" />
                   保存PDF
                 </button>
                 <button
                   onClick={handleSaveHtml}
                   className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white border border-indigo-600 rounded-lg hover:bg-indigo-700 transition-all font-medium text-sm shadow-sm"
                 >
                   <Download className="w-4 h-4" />
                   保存网页
                 </button>
                 <button
                   onClick={() => setResult(null)}
                   className="flex items-center gap-2 px-4 py-2 bg-white text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50 transition-all font-medium text-sm"
                 >
                   ← 重新排盘
                 </button>
               </div>
            </div>

            {/* The Chart */}
            <section className="space-y-4 break-inside-avoid" id="result-chart-section">
              <div className="flex flex-col gap-1">
                <h3 className="text-xl font-bold text-gray-700 flex items-center gap-2">
                   <span className="w-1 h-6 bg-indigo-600 rounded-full"></span>
                   流年大运走势图 (100年)
                </h3>
                {peakYearItem && (
                   <p className="text-sm font-bold text-indigo-800 bg-indigo-50 border border-indigo-100 rounded px-2 py-1 inline-flex items-center gap-2 self-start mt-1">
                     <Trophy className="w-3 h-3 text-amber-500" />
                     人生巅峰年份：{peakYearItem.year}年 ({peakYearItem.ganZhi}) - {peakYearItem.age}岁，评分 <span className="text-amber-600 text-lg">{peakYearItem.high}</span>
                   </p>
                )}
              </div>

              <p className="text-sm text-gray-500 mb-2 no-print">
                <span className="text-green-600 font-bold">绿色K线</span> 代表运势上涨（吉），
                <span className="text-red-600 font-bold">红色K线</span> 代表运势下跌（凶）。
                <span className="text-red-500 font-bold">★</span> 标记为全盘最高运势点。
              </p>
              {hasEmptyKLine ? (
                <div className="bg-gray-100 rounded-xl p-8 text-center">
                  <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p className="text-gray-600 font-medium">K线数据生成失败</p>
                  <p className="text-sm text-gray-500 mt-1">请点击上方"重新计算"按钮重试</p>
                </div>
              ) : (
                <Suspense fallback={<LoadingFallback />}>
                  <LifeKLineChart data={result.chartData} />
                </Suspense>
              )}
            </section>

            {/* The Text Report */}
            <section id="analysis-result-container">
              <Suspense fallback={<LoadingFallback />}>
                <AnalysisResult analysis={result.analysis} />
              </Suspense>
            </section>

            {/* Print Only: Detailed Table */}
            <div className="hidden print:block mt-8 break-before-page">
               <div className="p-4 border-b border-gray-100 bg-gray-50 flex items-center gap-2 mb-4">
                  <div className="w-1 h-5 bg-indigo-600 rounded-full"></div>
                  <h3 className="text-xl font-bold text-gray-800 font-serif-sc">流年详批全表</h3>
               </div>
               <table className="w-full text-left border-collapse text-sm">
                 <thead>
                   <tr className="bg-gray-100 text-gray-600 font-bold uppercase tracking-wider">
                     <th className="p-2 border border-gray-200 text-center w-16">年龄</th>
                     <th className="p-2 border border-gray-200 text-center w-24">流年</th>
                     <th className="p-2 border border-gray-200 text-center w-24">大运</th>
                     <th className="p-2 border border-gray-200 text-center w-16">评分</th>
                     <th className="p-2 border border-gray-200">运势批断</th>
                   </tr>
                 </thead>
                 <tbody>
                   {result.chartData.map((item) => (
                     <tr key={item.age} className="border-b border-gray-100 break-inside-avoid">
                       <td className="p-2 border border-gray-100 text-center font-mono">{item.age}</td>
                       <td className="p-2 border border-gray-100 text-center font-bold">{item.year} {item.ganZhi}</td>
                       <td className="p-2 border border-gray-100 text-center">{item.daYun || '-'}</td>
                       <td className={`p-2 border border-gray-100 text-center font-bold ${item.close >= item.open ? 'text-green-600' : 'text-red-600'}`}>
                         {item.score}
                       </td>
                       <td className="p-2 border border-gray-100 text-gray-700 text-justify text-xs leading-relaxed">
                         {item.reason}
                       </td>
                     </tr>
                   ))}
                 </tbody>
               </table>
            </div>
          </div>
        )}
      </div>

      {/* Partial Results Modal */}
      <PartialResultsModal
        isOpen={showPartialResults}
        onClose={() => setShowPartialResults(false)}
        agentStatuses={agentStatuses}
        result={result}
      />

      {/* Save Profile Dialog */}
      <SaveProfileDialog
        isOpen={showSaveDialog}
        onClose={() => setShowSaveDialog(false)}
        onSave={handleSaveProfile}
        baziInfo={{
          yearPillar: currentInput?.yearPillar || '',
          monthPillar: currentInput?.monthPillar || '',
          dayPillar: currentInput?.dayPillar || '',
          hourPillar: currentInput?.hourPillar || '',
          birthYear: currentInput?.birthYear || '',
          gender: currentInput?.gender === Gender.MALE ? 'Male' : 'Female',
        }}
      />
    </>
  );
};

export default HomePage;
