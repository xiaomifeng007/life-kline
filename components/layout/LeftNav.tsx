import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Sparkles, Home, BookOpen, FolderOpen, Send, User, Coins, LogIn, UserPlus, LogOut, LayoutDashboard } from 'lucide-react';

interface LeftNavProps {
  isLoggedIn: boolean;
  userInfo: { email: string; points: number } | null;
  onLoginClick: () => void;
  onLogout: () => void;
}

const LeftNav: React.FC<LeftNavProps> = ({
  isLoggedIn,
  userInfo,
  onLoginClick,
  onLogout,
}) => {
  const location = useLocation();
  return (
    <div className="flex flex-col h-full p-4">
      {/* Logo with Pro Badge */}
      <NavLink to="/" className="flex items-center gap-3 mb-8 hover:opacity-80 transition-opacity">
        <div className="bg-black text-white p-2 rounded-lg">
          <Sparkles className="w-6 h-6" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-serif-sc font-bold text-gray-900 tracking-wide">人生K线</h1>
            <span className="px-2 py-0.5 text-[10px] font-bold bg-gradient-to-r from-amber-400 to-orange-500 text-white rounded-full shadow-sm">
              Pro
            </span>
          </div>
          <p className="text-[10px] text-gray-500 tracking-wide mt-0.5">命理加强版 | Life Kline Pro</p>
        </div>
      </NavLink>

      {/* Navigation Items */}
      <nav className="flex-1 space-y-2">
        <NavLink
          to="/"
          className={({ isActive }) =>
            `flex items-center gap-4 px-4 py-3 rounded-full transition-all ${
              isActive
                ? 'bg-indigo-100 text-indigo-700 font-semibold'
                : 'text-gray-700 hover:bg-gray-100'
            }`
          }
        >
          <Home className="w-6 h-6" />
          <span className="text-lg">首页</span>
        </NavLink>

        <NavLink
          to="/knowledge"
          className={({ isActive }) =>
            `flex items-center gap-4 px-4 py-3 rounded-full transition-all ${
              isActive
                ? 'bg-indigo-100 text-indigo-700 font-semibold'
                : 'text-gray-700 hover:bg-gray-100'
            }`
          }
        >
          <BookOpen className="w-6 h-6" />
          <span className="text-lg">知识中心</span>
        </NavLink>

        <NavLink
          to="/cases"
          className={({ isActive }) =>
            `flex items-center gap-4 px-4 py-3 rounded-full transition-all ${
              isActive
                ? 'bg-indigo-100 text-indigo-700 font-semibold'
                : 'text-gray-700 hover:bg-gray-100'
            }`
          }
        >
          <FolderOpen className="w-6 h-6" />
          <span className="text-lg">案例库</span>
        </NavLink>

        {/* Dashboard - Only show when logged in */}
        {isLoggedIn && (
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              `flex items-center gap-4 px-4 py-3 rounded-full transition-all ${
                isActive || location.pathname.startsWith('/dashboard')
                  ? 'bg-indigo-100 text-indigo-700 font-semibold'
                  : 'text-gray-700 hover:bg-gray-100'
              }`
            }
          >
            <LayoutDashboard className="w-6 h-6" />
            <span className="text-lg">控制面板</span>
          </NavLink>
        )}

        {/* Telegram Link */}
        <a
          href="https://t.me/+HmqljTJNwaIxZDJl"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-4 px-4 py-3 rounded-full bg-[#0088cc] text-white hover:bg-[#0077b3] transition-all shadow-sm mt-4"
        >
          <Send className="w-6 h-6" />
          <span className="text-lg font-medium">Telegram社群</span>
        </a>
      </nav>

      {/* User Status Section */}
      <div className="mt-auto pt-4 border-t border-gray-200">
        {isLoggedIn && userInfo ? (
          <div className="space-y-3">
            {/* User Info Display */}
            <div className="bg-gradient-to-r from-indigo-50 to-purple-50 p-4 rounded-xl border border-indigo-100">
              <div className="flex items-center gap-2 mb-2">
                <User className="w-4 h-4 text-indigo-600" />
                <span className="text-sm font-medium text-gray-900 truncate">
                  {userInfo.email.split('@')[0]}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Coins className="w-5 h-5 text-amber-500" />
                <span className="text-lg font-bold text-amber-600">
                  {userInfo.points}
                </span>
                <span className="text-xs text-gray-500">点</span>
              </div>
            </div>

            {/* Logout Button */}
            <button
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-all"
            >
              <LogOut className="w-4 h-4" />
              退出登录
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {/* Login Button */}
            <button
              onClick={onLoginClick}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-gray-700 hover:text-indigo-600 hover:bg-gray-100 rounded-lg transition-all border border-gray-300"
            >
              <LogIn className="w-4 h-4" />
              登录
            </button>

            {/* Register Button */}
            <button
              onClick={onLoginClick}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 rounded-lg shadow-sm transition-all"
            >
              <UserPlus className="w-4 h-4" />
              注册
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default LeftNav;
