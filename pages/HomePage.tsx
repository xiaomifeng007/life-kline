import React, { useState, useMemo, useEffect, lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import BaziForm from '../components/BaziForm';
import { UserInput, LifeDestinyResult } from '../types';
import { generateLifeAnalysis } from '../services/geminiService';
import { API_STATUS } from '../constants';
import { AlertCircle, Download, Printer, Trophy, Loader2, BookOpen, Users } from 'lucide-react';
import SEO from '../components/SEO';
import SharePanel from '../components/share/SharePanel';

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

// Local history storage
const HISTORY_STORAGE_KEY = 'lifekline_history';
const MAX_LOCAL_HISTORY = 10;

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
  const [showSharePanel, setShowSharePanel] = useState(false);

  // Load result from history
  const handleHistorySelect = (historyResult: LifeDestinyResult, historyInput: UserInput) => {
    setResult(historyResult);
    setUserName(historyInput.name || '');
    setCurrentInput(historyInput);
    setError(null);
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

    try {
      const response = await generateLifeAnalysis(data);
      setResult(response.result);
      setIsGuest(response.isGuest);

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
      setError(err.message || "An unexpected error occurred during analysis. Please try again.");
    } finally {
      setLoading(false);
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

  // Generate share URL
  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <>
      <SEO
        title="人生K线 - 洞悉命运起伏，预见人生轨迹"
        description="结合传统八字命理与金融可视化技术，将您的一生运势绘制成K线图。发现人生牛市，规避风险熊市，把握关键转折点。"
        url="/"
      />

      {/* Guest banner */}
      {isGuest && result && !isLoggedIn && (
        <div className="fixed top-16 left-0 right-0 z-40 bg-gradient-to-r from-amber-500 to-orange-500 text-white py-2 px-4 text-center text-sm font-medium no-print">
          <span>You're in free trial mode - </span>
          <button
            onClick={openRegisterModal}
            className="underline font-bold hover:text-yellow-200"
          >
            Register
          </button>
          <span> to save results and get more analysis credits</span>
        </div>
      )}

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
            <BaziForm onSubmit={handleFormSubmit} isLoading={loading} isLoggedIn={isLoggedIn} />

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
          <div className="animate-fade-in space-y-12">

            <div className="flex flex-col md:flex-row justify-between items-end md:items-center border-b border-gray-200 pb-4 gap-4">
               <h2 className="text-2xl font-bold font-serif-sc text-gray-800">
                 {userName ? `${userName}的` : ''}命盘分析报告
               </h2>

               <div className="flex gap-3 no-print">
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
                   onClick={() => setShowSharePanel(true)}
                   className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all font-medium text-sm shadow-sm"
                 >
                   分享结果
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
              <Suspense fallback={<LoadingFallback />}>
                <LifeKLineChart data={result.chartData} />
              </Suspense>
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

      {/* Share Panel Modal */}
      {showSharePanel && result && (
        <SharePanel
          title={`${userName ? userName + '的' : ''}人生K线分析结果`}
          description={`人生巅峰年份：${peakYearItem?.year}年，评分${peakYearItem?.high}`}
          url={shareUrl}
          targetElementId="result-chart-section"
          onClose={() => setShowSharePanel(false)}
        />
      )}
    </>
  );
};

export default HomePage;
