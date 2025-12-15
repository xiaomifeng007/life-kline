import React from 'react';
import { CTACard } from '../widgets/CTACard';
import { UserCard } from '../widgets/UserCard';
import { TrendingCard } from '../widgets/TrendingCard';
import { CommunityCard } from '../widgets/CommunityCard';

interface RightSidebarProps {
  isLoggedIn: boolean;
  userInfo: { email: string; points: number } | null;
  onLogin: () => void;
  onLogout: () => void;
  onGenerate: () => void;
}

const RightSidebar: React.FC<RightSidebarProps> = ({
  isLoggedIn,
  userInfo,
  onLogin,
  onLogout,
  onGenerate,
}) => {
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

  return (
    <div className="space-y-4">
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
