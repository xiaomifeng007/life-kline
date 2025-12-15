import React from 'react';
import { NavLink } from 'react-router-dom';
import { Sparkles, Twitter, User, Coins, LogOut, LogIn, UserPlus, Send } from 'lucide-react';

interface HeaderProps {
  isLoggedIn: boolean;
  userInfo: { email: string; points: number } | null;
  isGuest: boolean;
  showUserMenu: boolean;
  setShowUserMenu: (show: boolean) => void;
  onLoginClick: () => void;
  onLogout: () => void;
}

const Header: React.FC<HeaderProps> = ({
  isLoggedIn,
  userInfo,
  showUserMenu,
  setShowUserMenu,
  onLoginClick,
  onLogout,
}) => {
  return (
    <header className="w-full bg-white border-b border-gray-200 py-4 sticky top-0 z-50 no-print">
      <div className="max-w-7xl mx-auto px-4 flex items-center justify-between">
        {/* Logo */}
        <NavLink to="/" className="flex items-center hover:opacity-80 transition-opacity">
          <img src="/logo-full.svg" alt="人生K线" className="h-10 w-auto" />
        </NavLink>

        {/* Navigation & Actions */}
        <div className="flex items-center gap-3">
          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-2">
            <NavLink
              to="/knowledge"
              className={({ isActive }) =>
                `px-4 py-2 text-sm font-medium rounded-full transition-all ${
                  isActive
                    ? 'bg-indigo-100 text-indigo-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`
              }
            >
              知识中心
            </NavLink>
            <NavLink
              to="/cases"
              className={({ isActive }) =>
                `px-4 py-2 text-sm font-medium rounded-full transition-all ${
                  isActive
                    ? 'bg-indigo-100 text-indigo-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`
              }
            >
              案例库
            </NavLink>
          </nav>

          {/* Telegram Link */}
          <a
            href="https://t.me/+HmqljTJNwaIxZDJl"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#0088cc] text-white rounded-full hover:bg-[#0077b3] transition-all shadow-sm"
          >
            <Send className="w-4 h-4" />
            Telegram社群
          </a>

          {/* User Status Display */}
          {isLoggedIn && userInfo ? (
            <div className="relative">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-3 bg-gradient-to-r from-indigo-50 to-purple-50 px-4 py-2 rounded-full border border-indigo-100 hover:shadow-md transition-all"
              >
                <div className="flex items-center gap-1.5 text-indigo-700">
                  <User className="w-4 h-4" />
                  <span className="text-sm font-medium truncate max-w-[100px] hidden sm:inline">
                    {userInfo.email.split('@')[0]}
                  </span>
                </div>
                <div className="w-px h-4 bg-indigo-200"></div>
                <div className="flex items-center gap-1 text-amber-600">
                  <Coins className="w-4 h-4" />
                  <span className="text-sm font-bold">{userInfo.points}</span>
                </div>
              </button>

              {/* User Menu Dropdown */}
              {showUserMenu && (
                <div className="absolute right-0 top-full mt-2 bg-white rounded-xl shadow-xl border border-gray-200 py-2 min-w-[200px] z-50">
                  <div className="px-4 py-2 border-b border-gray-100">
                    <p className="text-xs text-gray-500">当前账号</p>
                    <p className="text-sm font-medium text-gray-800 truncate">{userInfo.email}</p>
                  </div>
                  <div className="px-4 py-2 border-b border-gray-100">
                    <p className="text-xs text-gray-500">点数余额</p>
                    <p className="text-lg font-bold text-amber-600">
                      {userInfo.points} <span className="text-xs text-gray-500">点</span>
                    </p>
                  </div>
                  <button
                    onClick={onLogout}
                    className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    退出登录
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={onLoginClick}
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-700 hover:text-indigo-600 hover:bg-gray-100 rounded-lg transition-all"
              >
                <LogIn className="w-4 h-4" />
                <span className="hidden sm:inline">登录</span>
              </button>
              <button
                onClick={onLoginClick}
                className="flex items-center gap-1.5 px-4 py-2 text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 rounded-lg shadow-sm transition-all"
              >
                <UserPlus className="w-4 h-4" />
                <span className="hidden sm:inline">注册</span>
              </button>
            </div>
          )}

          {/* Twitter Link */}
          <a
            href="https://x.com/laoshiline"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:flex items-center gap-2 text-sm text-gray-500 font-medium bg-gray-100 hover:bg-gray-200 hover:text-indigo-600 px-3 py-1.5 rounded-full transition-all"
          >
            <Twitter className="w-4 h-4" />
            @laoshiline
          </a>
        </div>
      </div>
    </header>
  );
};

export default Header;
