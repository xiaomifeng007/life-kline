import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, TrendingUp, Star, ChevronRight } from 'lucide-react';
import { CTACard } from '../widgets/CTACard';
import { UserCard } from '../widgets/UserCard';
import { TrendingCard } from '../widgets/TrendingCard';
import { CommunityCard } from '../widgets/CommunityCard';
import { DailyFortuneCard } from '../fortune/DailyFortuneCard';
import { ProfileInfo } from '../fortune/ProfileQuickSwitch';

const PROFILES_STORAGE_KEY = 'lifekline_profiles';

interface UserProfile {
  id: string;
  name: string;
  gender: string;
  birthYear: number;
  yearPillar?: string;
  monthPillar?: string;
  dayPillar?: string;
  hourPillar?: string;
}

interface DailyFortuneData {
  date: string;
  dayGanZhi: string;
  lunarDate: string;
  overallScore: number;
  overallTrend: 'up' | 'down' | 'stable';
  overallSummary: string;
  career: { score: number; trend: 'up' | 'down' | 'stable'; description: string; advice: string; keyPoint: string };
  wealth: { score: number; trend: 'up' | 'down' | 'stable'; description: string; advice: string; keyPoint: string };
  relationship: { score: number; trend: 'up' | 'down' | 'stable'; description: string; advice: string; keyPoint: string };
  health: { score: number; trend: 'up' | 'down' | 'stable'; description: string; advice: string; keyPoint: string };
  luckyElements?: { colors: string[]; directions: string[]; numbers: number[]; zodiac: string[] };
}

interface RightSidebarProps {
  isLoggedIn: boolean;
  userInfo: { email: string; points: number } | null;
  onLogin: () => void;
  onLogout: () => void;
  onGenerate: () => void;
}

// 月度运势卡片组件
const MonthlyFortuneCard: React.FC<{ profileId: string | null; onViewDetail: () => void }> = ({
  profileId,
  onViewDetail,
}) => {
  const [fortune, setFortune] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  const monthStr = new Date().toLocaleDateString('zh-CN', { month: 'long' });

  useEffect(() => {
    if (profileId) {
      fetchMonthlyFortune();
    }
  }, [profileId]);

  const fetchMonthlyFortune = async () => {
    if (!profileId) return;
    setLoading(true);
    try {
      const response = await fetch(
        `/api/fortune/monthly/${currentYear}/${currentMonth}?profileId=${profileId}`
      );
      if (response.ok) {
        const data = await response.json();
        setFortune(data.fortune);
      }
    } catch (err) {
      console.error('获取月度运势失败:', err);
    } finally {
      setLoading(false);
    }
  };

  if (!profileId) {
    return (
      <div className="bg-gradient-to-br from-blue-50 to-cyan-50 border border-blue-100 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-2">
          <Calendar className="w-5 h-5 text-blue-500" />
          <h3 className="font-semibold text-gray-800">{monthStr}运势</h3>
        </div>
        <p className="text-sm text-gray-500">选择档案查看本月运势</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-4 animate-pulse">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-5 h-5 bg-gray-200 rounded" />
          <div className="h-5 bg-gray-200 rounded w-20" />
        </div>
        <div className="h-10 bg-gray-200 rounded" />
      </div>
    );
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-blue-500" />
          <h3 className="font-semibold text-gray-800">{monthStr}运势</h3>
          <span className="px-1.5 py-0.5 bg-green-100 text-green-600 text-xs rounded-full">免费</span>
        </div>
      </div>
      {fortune ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">综合评分</span>
            <span className="text-lg font-bold text-blue-600">{fortune.overallScore}</span>
          </div>
          <p className="text-xs text-gray-500 line-clamp-2">{fortune.theme}</p>
          <button
            onClick={onViewDetail}
            className="w-full py-1.5 text-sm text-blue-600 hover:bg-blue-50 rounded-lg flex items-center justify-center gap-1"
          >
            查看详情 <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <p className="text-sm text-gray-500">加载中...</p>
      )}
    </div>
  );
};

// 年度运势卡片组件
const YearlyFortuneCard: React.FC<{ profileId: string | null; onViewDetail: () => void }> = ({
  profileId,
  onViewDetail,
}) => {
  const [fortune, setFortune] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    if (profileId) {
      fetchYearlyFortune();
    }
  }, [profileId]);

  const fetchYearlyFortune = async () => {
    if (!profileId) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/fortune/yearly/${currentYear}?profileId=${profileId}`);
      if (response.ok) {
        const data = await response.json();
        setFortune(data.fortune);
      }
    } catch (err) {
      console.error('获取年度运势失败:', err);
    } finally {
      setLoading(false);
    }
  };

  if (!profileId) {
    return (
      <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-100 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-2">
          <TrendingUp className="w-5 h-5 text-amber-500" />
          <h3 className="font-semibold text-gray-800">{currentYear}年运势</h3>
        </div>
        <p className="text-sm text-gray-500">选择档案查看今年运势</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-4 animate-pulse">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-5 h-5 bg-gray-200 rounded" />
          <div className="h-5 bg-gray-200 rounded w-24" />
        </div>
        <div className="h-10 bg-gray-200 rounded" />
      </div>
    );
  }

  const getTrendText = (trend: string) => {
    switch (trend) {
      case 'rising': return '上升期';
      case 'stable': return '平稳期';
      case 'volatile': return '波动期';
      case 'declining': return '调整期';
      default: return '平稳期';
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-amber-500" />
          <h3 className="font-semibold text-gray-800">{currentYear}年运势</h3>
          <span className="px-1.5 py-0.5 bg-green-100 text-green-600 text-xs rounded-full">免费</span>
        </div>
      </div>
      {fortune ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">综合评分</span>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-amber-600">{fortune.overallScore}</span>
              <span className="text-xs px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded">
                {getTrendText(fortune.overallTrend)}
              </span>
            </div>
          </div>
          <div className="text-xs text-gray-500">
            <span className="text-green-600">吉月:</span> {fortune.favorableMonths?.slice(0, 3).join('、')}月
          </div>
          <button
            onClick={onViewDetail}
            className="w-full py-1.5 text-sm text-amber-600 hover:bg-amber-50 rounded-lg flex items-center justify-center gap-1"
          >
            查看详情 <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <p className="text-sm text-gray-500">加载中...</p>
      )}
    </div>
  );
};

const RightSidebar: React.FC<RightSidebarProps> = ({
  isLoggedIn,
  userInfo,
  onLogin,
  onLogout,
  onGenerate,
}) => {
  const navigate = useNavigate();
  const [currentProfile, setCurrentProfile] = useState<UserProfile | null>(null);
  const [allProfiles, setAllProfiles] = useState<ProfileInfo[]>([]);

  // Load all profiles from localStorage
  const loadProfiles = useCallback(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(PROFILES_STORAGE_KEY);
        if (saved) {
          const profiles = JSON.parse(saved);
          // Convert to ProfileInfo format
          const profileInfos: ProfileInfo[] = profiles.map((p: UserProfile) => ({
            id: p.id,
            name: p.name,
            yearPillar: p.yearPillar || '',
            monthPillar: p.monthPillar || '',
            dayPillar: p.dayPillar || '',
            hourPillar: p.hourPillar || '',
          }));
          setAllProfiles(profileInfos);
        }
      } catch {
        setAllProfiles([]);
      }
    }
  }, []);

  // Load current profile from localStorage
  const loadCurrentProfile = useCallback(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('lifekline_current_profile');
      if (saved) {
        try {
          setCurrentProfile(JSON.parse(saved));
        } catch {
          setCurrentProfile(null);
        }
      }
    }
  }, []);

  useEffect(() => {
    loadProfiles();
    loadCurrentProfile();

    // Listen for storage changes (profile selection in other components)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'lifekline_current_profile') {
        loadCurrentProfile();
      } else if (e.key === PROFILES_STORAGE_KEY) {
        loadProfiles();
      }
    };

    window.addEventListener('storage', handleStorageChange);

    // Also listen for custom event within same tab
    const handleProfileChange = () => {
      loadCurrentProfile();
      loadProfiles();
    };
    window.addEventListener('profileChanged', handleProfileChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('profileChanged', handleProfileChange);
    };
  }, [loadProfiles, loadCurrentProfile]);

  // Handle profile change
  const handleProfileChange = useCallback((profileId: string) => {
    const profile = allProfiles.find(p => p.id === profileId);
    if (profile) {
      const fullProfile: UserProfile = {
        id: profile.id,
        name: profile.name,
        gender: '',
        birthYear: 0,
        yearPillar: profile.yearPillar,
        monthPillar: profile.monthPillar,
        dayPillar: profile.dayPillar,
        hourPillar: profile.hourPillar,
      };
      setCurrentProfile(fullProfile);
      localStorage.setItem('lifekline_current_profile', JSON.stringify(fullProfile));
      // Dispatch custom event for other components in same tab
      window.dispatchEvent(new Event('profileChanged'));
    }
  }, [allProfiles]);

  // Handle manage profiles click
  const handleManageProfiles = useCallback(() => {
    navigate('/dashboard?tab=profiles');
  }, [navigate]);

  // Sample trending data
  const trendingCases = [
    { id: 'early', name: '早发型', count: 1280 },
    { id: 'late', name: '晚成型', count: 956 },
    { id: 'volatile', name: '大起大落型', count: 734 },
  ];

  const trendingCategories = [
    { id: 'basics', name: '八字基础', count: 450 },
    { id: 'dayun', name: '大运流年', count: 320 },
    { id: 'career', name: '事业财运', count: 280 },
  ];

  const handleCaseClick = (caseId: string) => {
    window.location.href = `/cases?type=${caseId}`;
  };

  const handleCategoryClick = (categoryId: string) => {
    window.location.href = `/knowledge?category=${categoryId}`;
  };

  const handleViewDailyFortuneDetail = (fortune: DailyFortuneData) => {
    // Navigate to daily fortune detail page
    navigate(`/fortune/daily/${fortune.date}`);
  };

  const handleRequestEnhanced = () => {
    // This will be handled by the DailyFortuneCard component
    // It will show confirmation dialog and request AI enhancement
  };

  return (
    <div className="space-y-4">
      {/* Daily Fortune Card - Priority 1 */}
      <DailyFortuneCard
        profileId={currentProfile?.id || null}
        profiles={allProfiles}
        onProfileChange={handleProfileChange}
        onManageProfiles={handleManageProfiles}
        isLoggedIn={isLoggedIn}
        userPoints={userInfo?.points || 0}
        onViewDetail={handleViewDailyFortuneDetail}
        onRequestEnhanced={handleRequestEnhanced}
        onLogin={onLogin}
      />

      {/* Monthly Fortune Card - Priority 2 */}
      <MonthlyFortuneCard
        profileId={currentProfile?.id || null}
        onViewDetail={() => navigate('/fortune/monthly')}
      />

      {/* Yearly Fortune Card - Priority 3 */}
      <YearlyFortuneCard
        profileId={currentProfile?.id || null}
        onViewDetail={() => navigate('/fortune/yearly')}
      />

      {/* CTA Card */}
      <CTACard onGenerate={onGenerate} />

      {/* User Card */}
      <UserCard
        isLoggedIn={isLoggedIn}
        userInfo={userInfo ? { email: userInfo.email, credits: userInfo.points } : undefined}
        onLogin={onLogin}
        onLogout={onLogout}
      />

      {/* Trending */}
      <TrendingCard
        trendingCases={trendingCases}
        trendingCategories={trendingCategories}
        onCaseClick={handleCaseClick}
        onCategoryClick={handleCategoryClick}
      />

      {/* Community */}
      <CommunityCard />

      {/* Disclaimer */}
      <div className="text-xs text-gray-400 text-center px-4 py-2">
        仅供娱乐与文化研究，请勿迷信
      </div>
    </div>
  );
};

export default RightSidebar;
