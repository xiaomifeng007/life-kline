import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  User,
  Coins,
  History,
  Plus,
  Settings,
  TrendingUp,
  Share2,
  Award,
  Calendar,
  Star,
  Eye,
  Edit,
  Trash2,
  ChevronRight,
  Loader2,
  RefreshCw,
  LogOut,
  Ticket,
  Check,
  X
} from 'lucide-react';
import ProfileManager from '../components/profile/ProfileManager';
import { UserInput, Gender, LifeDestinyResult, HistoryListItem, UserProfile } from '../types';

interface DashboardStats {
  profileCount: number;
  totalAnalyses: number;
  totalShares: number;
  pointsEarned: number;
}

interface ShareReward {
  id: string;
  createdAt: string;
  points: number;
  sharerEmail?: string;
}

interface UserInfo {
  email: string;
  points: number;
}

interface DashboardPageProps {
  isLoggedIn: boolean;
  userInfo: UserInfo | null;
  onLoginClick: () => void;
  onLogout: () => void;
}

const DashboardPage: React.FC<DashboardPageProps> = ({
  isLoggedIn,
  userInfo,
  onLoginClick,
  onLogout
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'overview' | 'profiles' | 'fortune' | 'history'>('overview');
  const [stats, setStats] = useState<DashboardStats>({
    profileCount: 0,
    totalAnalyses: 0,
    totalShares: 0,
    pointsEarned: 0
  });
  const [recentAnalyses, setRecentAnalyses] = useState<HistoryListItem[]>([]);
  const [shareRewards, setShareRewards] = useState<ShareReward[]>([]);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [animatedPoints, setAnimatedPoints] = useState(0);

  // Voucher redemption states
  const [voucherCode, setVoucherCode] = useState('');
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [redeemResult, setRedeemResult] = useState<{ success: boolean; message: string; points?: number } | null>(null);
  const [showRedeemInput, setShowRedeemInput] = useState(false);

  // Handle tab from URL
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab && ['overview', 'profiles', 'fortune', 'history'].includes(tab)) {
      setActiveTab(tab as any);
    }
  }, [searchParams]);

  // Handle voucher redemption
  const handleRedeem = async () => {
    if (!voucherCode.trim()) return;

    setIsRedeeming(true);
    setRedeemResult(null);

    try {
      const response = await fetch('/api/voucher/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ code: voucherCode.trim().toUpperCase() }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setRedeemResult({ success: true, message: data.message, points: data.points });
        setVoucherCode('');
        // Refresh page to update points
        setTimeout(() => window.location.reload(), 1500);
      } else {
        setRedeemResult({ success: false, message: data.message || '兑换失败' });
      }
    } catch (err) {
      setRedeemResult({ success: false, message: '网络错误，请重试' });
    } finally {
      setIsRedeeming(false);
    }
  };

  // Animate points balance on load
  useEffect(() => {
    if (userInfo?.points) {
      const targetPoints = userInfo.points;
      const duration = 1500; // 1.5 seconds
      const steps = 30;
      const increment = targetPoints / steps;
      let current = 0;

      const timer = setInterval(() => {
        current += increment;
        if (current >= targetPoints) {
          setAnimatedPoints(targetPoints);
          clearInterval(timer);
        } else {
          setAnimatedPoints(Math.floor(current));
        }
      }, duration / steps);

      return () => clearInterval(timer);
    }
  }, [userInfo?.points]);

  // Fetch dashboard data
  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!isLoggedIn) return;

      setIsLoading(true);
      setError(null);

      try {
        // Fetch profiles from localStorage
        if (typeof window !== 'undefined') {
          const savedProfiles = localStorage.getItem('lifekline_profiles');
          if (savedProfiles) {
            const parsed = JSON.parse(savedProfiles);
            setProfiles(parsed);
            setStats(prev => ({ ...prev, profileCount: parsed.length }));
          }
        }

        // Fetch recent analyses
        try {
          const historyResponse = await fetch('/api/history', {
            credentials: 'include'
          });
          if (historyResponse.ok) {
            const historyData = await historyResponse.json();
            setRecentAnalyses(historyData.items?.slice(0, 5) || []);
            setStats(prev => ({ ...prev, totalAnalyses: historyData.total || 0 }));
          }
        } catch (err) {
          console.error('Failed to fetch history:', err);
          // Fallback to localStorage
          const localHistory = localStorage.getItem('lifekline_history');
          if (localHistory) {
            const parsed = JSON.parse(localHistory);
            setRecentAnalyses(parsed.slice(0, 5).map((item: any) => ({
              id: item.id,
              createdAt: item.createdAt,
              cost: item.cost || 0,
              summary: item.result?.analysis?.summary || '历史分析'
            })));
          }
        }

        // Fetch share rewards
        try {
          const shareResponse = await fetch('/api/share/history', {
            credentials: 'include'
          });
          if (shareResponse.ok) {
            const shareData = await shareResponse.json();
            setShareRewards(shareData.rewards?.slice(0, 5) || []);
            const totalPoints = shareData.rewards?.reduce((sum: number, r: ShareReward) => sum + r.points, 0) || 0;
            setStats(prev => ({ ...prev, totalShares: shareData.rewards?.length || 0, pointsEarned: totalPoints }));
          }
        } catch (err) {
          console.error('Failed to fetch share rewards:', err);
        }

      } catch (err) {
        setError('Failed to load dashboard data');
        console.error('Dashboard error:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchDashboardData();
  }, [isLoggedIn]);

  const handleViewHistory = () => {
    navigate('/');
    // Scroll to history section
    setTimeout(() => {
      const historyElement = document.getElementById('history-section');
      historyElement?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleAddProfile = () => {
    setActiveTab('profiles');
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays > 0) return `${diffDays}d ago`;
    if (diffHours > 0) return `${diffHours}h ago`;
    return 'Just now';
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg p-8 text-center">
          <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <User className="w-8 h-8 text-indigo-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Sign In Required</h2>
          <p className="text-gray-600 mb-6">
            Please sign in to access your dashboard and manage your profiles
          </p>
          <button
            onClick={onLoginClick}
            className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-lg hover:from-indigo-700 hover:to-purple-700 transition-all"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
              <p className="text-gray-600 mt-1">Welcome back, {userInfo?.email}</p>
            </div>
            <button
              onClick={onLogout}
              className="flex items-center space-x-2 px-4 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <LogOut className="w-5 h-5" />
              <span>Logout</span>
            </button>
          </div>

          {/* Points Balance with Animation */}
          <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl p-6 text-white">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center space-x-2 mb-2">
                  <Coins className="w-6 h-6" />
                  <span className="text-lg font-medium">积分余额</span>
                </div>
                <div className="text-4xl font-bold">
                  {animatedPoints.toLocaleString()}
                </div>
                <p className="text-indigo-100 mt-1">可用于分析测算</p>
              </div>
              <div className="text-right">
                <div className="text-2xl mb-1">🎯</div>
                <p className="text-sm text-indigo-100">等级 {Math.floor((userInfo?.points || 0) / 100) + 1}</p>
              </div>
            </div>

            {/* Voucher Redemption */}
            <div className="mt-4 pt-4 border-t border-white/20">
              {!showRedeemInput ? (
                <button
                  onClick={() => setShowRedeemInput(true)}
                  className="flex items-center gap-2 text-sm text-indigo-100 hover:text-white transition-colors"
                >
                  <Ticket className="w-4 h-4" />
                  <span>兑换点券</span>
                </button>
              ) : (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={voucherCode}
                      onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                      onKeyDown={(e) => e.key === 'Enter' && handleRedeem()}
                      placeholder="输入兑换码"
                      maxLength={8}
                      className="flex-1 px-3 py-2 bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-white/30 font-mono tracking-wider"
                    />
                    <button
                      onClick={handleRedeem}
                      disabled={isRedeeming || !voucherCode.trim()}
                      className="px-4 py-2 bg-white text-indigo-600 rounded-lg font-medium hover:bg-indigo-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                    >
                      {isRedeeming ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        '兑换'
                      )}
                    </button>
                    <button
                      onClick={() => {
                        setShowRedeemInput(false);
                        setVoucherCode('');
                        setRedeemResult(null);
                      }}
                      className="p-2 text-white/70 hover:text-white transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {redeemResult && (
                    <div className={`flex items-center gap-2 text-sm ${
                      redeemResult.success ? 'text-green-200' : 'text-red-200'
                    }`}>
                      {redeemResult.success ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <X className="w-4 h-4" />
                      )}
                      <span>{redeemResult.message}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="max-w-4xl mx-auto px-6 py-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <button
            onClick={handleAddProfile}
            className="bg-white p-4 rounded-xl shadow-sm hover:shadow-md transition-shadow text-center group"
          >
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-2 group-hover:bg-blue-200 transition-colors">
              <Plus className="w-6 h-6 text-blue-600" />
            </div>
            <span className="text-sm font-medium text-gray-700">Add Profile</span>
          </button>

          <button
            onClick={handleViewHistory}
            className="bg-white p-4 rounded-xl shadow-sm hover:shadow-md transition-shadow text-center group"
          >
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-2 group-hover:bg-green-200 transition-colors">
              <History className="w-6 h-6 text-green-600" />
            </div>
            <span className="text-sm font-medium text-gray-700">View History</span>
          </button>

          <button
            onClick={() => navigate('/knowledge')}
            className="bg-white p-4 rounded-xl shadow-sm hover:shadow-md transition-shadow text-center group"
          >
            <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-2 group-hover:bg-purple-200 transition-colors">
              <TrendingUp className="w-6 h-6 text-purple-600" />
            </div>
            <span className="text-sm font-medium text-gray-700">Learn More</span>
          </button>

          <button
            onClick={() => navigate('/cases')}
            className="bg-white p-4 rounded-xl shadow-sm hover:shadow-md transition-shadow text-center group"
          >
            <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-2 group-hover:bg-amber-200 transition-colors">
              <Eye className="w-6 h-6 text-amber-600" />
            </div>
            <span className="text-sm font-medium text-gray-700">Browse Cases</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="max-w-4xl mx-auto px-6">
        <div className="bg-white rounded-xl shadow-sm">
          <div className="flex border-b border-gray-200">
            {[
              { id: 'overview', label: 'Overview', icon: TrendingUp },
              { id: 'profiles', label: 'Profiles', icon: User },
              { id: 'fortune', label: 'Fortune', icon: Star },
              { id: 'history', label: 'History', icon: History }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 flex items-center justify-center space-x-2 py-4 px-6 font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                <tab.icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="p-6">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
              </div>
            ) : error ? (
              <div className="text-center py-12">
                <p className="text-red-600 mb-4">{error}</p>
                <button
                  onClick={() => window.location.reload()}
                  className="text-indigo-600 hover:text-indigo-800"
                >
                  Try Again
                </button>
              </div>
            ) : (
              <>
                {/* Overview Tab */}
                {activeTab === 'overview' && (
                  <div className="space-y-6">
                    {/* Stats Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <div className="text-2xl font-bold text-gray-900">{stats.profileCount}</div>
                        <div className="text-sm text-gray-600">Profiles</div>
                      </div>
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <div className="text-2xl font-bold text-gray-900">{stats.totalAnalyses}</div>
                        <div className="text-sm text-gray-600">Analyses</div>
                      </div>
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <div className="text-2xl font-bold text-gray-900">{stats.totalShares}</div>
                        <div className="text-sm text-gray-600">Shares</div>
                      </div>
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <div className="text-2xl font-bold text-gray-900">{stats.pointsEarned}</div>
                        <div className="text-sm text-gray-600">Points Earned</div>
                      </div>
                    </div>

                    {/* Recent Activity */}
                    <div className="grid md:grid-cols-2 gap-6">
                      {/* Recent Analyses */}
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900 mb-3">Recent Analyses</h3>
                        <div className="space-y-2">
                          {recentAnalyses.length > 0 ? (
                            recentAnalyses.slice(0, 3).map(analysis => (
                              <div key={analysis.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                <div className="flex-1">
                                  <div className="font-medium text-gray-900 truncate">{analysis.summary}</div>
                                  <div className="text-sm text-gray-500">{formatTime(analysis.createdAt)}</div>
                                </div>
                                <ChevronRight className="w-4 h-4 text-gray-400" />
                              </div>
                            ))
                          ) : (
                            <p className="text-gray-500 text-center py-4">No analyses yet</p>
                          )}
                        </div>
                      </div>

                      {/* Recent Rewards */}
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900 mb-3">Share Rewards</h3>
                        <div className="space-y-2">
                          {shareRewards.length > 0 ? (
                            shareRewards.slice(0, 3).map(reward => (
                              <div key={reward.id} className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                                <div className="flex-1">
                                  <div className="font-medium text-gray-900">Points Earned</div>
                                  <div className="text-sm text-gray-500">{formatTime(reward.createdAt)}</div>
                                </div>
                                <span className="text-green-600 font-medium">+{reward.points}</span>
                              </div>
                            ))
                          ) : (
                            <p className="text-gray-500 text-center py-4">No rewards yet</p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Fortune Preview */}
                    <div className="bg-gradient-to-r from-purple-50 to-indigo-50 p-6 rounded-xl">
                      <h3 className="text-lg font-semibold text-gray-900 mb-3">Today's Fortune</h3>
                      <div className="text-gray-700">
                        <p className="mb-2">🌟 Your luck is looking positive today! Consider making important decisions.</p>
                        <p className="text-sm text-gray-600">Lucky numbers: 7, 14, 21 | Lucky color: Blue</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Profiles Tab */}
                {activeTab === 'profiles' && (
                  <ProfileManager />
                )}

                {/* Fortune Tab */}
                {activeTab === 'fortune' && (
                  <div className="space-y-6">
                    <div className="text-center py-12">
                      <div className="text-6xl mb-4">🔮</div>
                      <h3 className="text-xl font-semibold text-gray-900 mb-2">Fortune Predictions</h3>
                      <p className="text-gray-600 mb-6">Get personalized fortune readings based on your Bazi analysis</p>
                      <button
                        onClick={() => navigate('/')}
                        className="px-6 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-medium rounded-lg hover:from-purple-700 hover:to-indigo-700 transition-all"
                      >
                        Start New Analysis
                      </button>
                    </div>

                    <div className="grid md:grid-cols-2 gap-6">
                      <div className="bg-amber-50 p-6 rounded-xl">
                        <h4 className="font-semibold text-gray-900 mb-2">📅 This Week</h4>
                        <p className="text-gray-700">A favorable week for career opportunities. Stay open to new connections.</p>
                      </div>
                      <div className="bg-blue-50 p-6 rounded-xl">
                        <h4 className="font-semibold text-gray-900 mb-2">💰 Wealth Outlook</h4>
                        <p className="text-gray-700">Financial stability is improving. Avoid impulsive investments.</p>
                      </div>
                      <div className="bg-pink-50 p-6 rounded-xl">
                        <h4 className="font-semibold text-gray-900 mb-2">❤️ Relationships</h4>
                        <p className="text-gray-700">Harmonious relationships await. Express your feelings honestly.</p>
                      </div>
                      <div className="bg-green-50 p-6 rounded-xl">
                        <h4 className="font-semibold text-gray-900 mb-2">🌟 Health</h4>
                        <p className="text-gray-700">Energy levels are high. Maintain your exercise routine.</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* History Tab */}
                {activeTab === 'history' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-gray-900">Analysis History</h3>
                      <button
                        onClick={() => navigate('/')}
                        className="text-indigo-600 hover:text-indigo-800 text-sm"
                      >
                        View All
                      </button>
                    </div>

                    {recentAnalyses.length > 0 ? (
                      recentAnalyses.map(analysis => (
                        <div key={analysis.id} className="bg-gray-50 p-4 rounded-lg">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h4 className="font-medium text-gray-900">{analysis.summary}</h4>
                              <div className="flex items-center space-x-4 mt-2 text-sm text-gray-500">
                                <span className="flex items-center">
                                  <Calendar className="w-4 h-4 mr-1" />
                                  {formatDate(analysis.createdAt)}
                                </span>
                                <span className="flex items-center">
                                  <Coins className="w-4 h-4 mr-1" />
                                  {analysis.cost} points
                                </span>
                              </div>
                            </div>
                            <button className="text-gray-400 hover:text-gray-600">
                              <ChevronRight className="w-5 h-5" />
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-12">
                        <History className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                        <p className="text-gray-500 mb-4">No analysis history yet</p>
                        <button
                          onClick={() => navigate('/')}
                          className="text-indigo-600 hover:text-indigo-800"
                        >
                          Start Your First Analysis
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;