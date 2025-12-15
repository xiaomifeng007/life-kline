import React from 'react';
import { TrendingUp, Flame } from 'lucide-react';

interface TrendingCase {
  id: string;
  name: string;
  count: number;
}

interface TrendingCategory {
  id: string;
  name: string;
  count: number;
}

interface TrendingCardProps {
  trendingCases: TrendingCase[];
  trendingCategories: TrendingCategory[];
  onCaseClick: (caseId: string) => void;
  onCategoryClick: (categoryId: string) => void;
}

export const TrendingCard: React.FC<TrendingCardProps> = ({
  trendingCases,
  trendingCategories,
  onCaseClick,
  onCategoryClick,
}) => {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <Flame className="w-5 h-5 text-orange-500" />
        <h3 className="text-sm font-bold text-gray-800">热门推荐</h3>
      </div>

      {/* Trending Cases */}
      {trendingCases.length > 0 && (
        <div className="mb-4">
          <div className="text-xs font-medium text-gray-500 mb-2">热门案例类型</div>
          <div className="space-y-2">
            {trendingCases.map((item) => (
              <button
                key={item.id}
                onClick={() => onCaseClick(item.id)}
                className="w-full flex items-center justify-between bg-gray-50 hover:bg-purple-50 rounded-lg p-2.5 transition-colors group"
              >
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-3.5 h-3.5 text-gray-400 group-hover:text-purple-600" />
                  <span className="text-sm text-gray-700 group-hover:text-purple-700">
                    {item.name}
                  </span>
                </div>
                <span className="text-xs text-gray-400 group-hover:text-purple-600">
                  {item.count}+ 次查看
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Trending Categories */}
      {trendingCategories.length > 0 && (
        <div>
          <div className="text-xs font-medium text-gray-500 mb-2">热门知识分类</div>
          <div className="flex flex-wrap gap-2">
            {trendingCategories.map((item) => (
              <button
                key={item.id}
                onClick={() => onCategoryClick(item.id)}
                className="bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-medium px-3 py-1.5 rounded-full transition-colors"
              >
                {item.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
