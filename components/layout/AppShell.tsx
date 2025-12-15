import React from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import LeftNav from './LeftNav';
import MobileNav from './MobileNav';
import RightSidebar from './RightSidebar';

interface AppShellProps {
  isLoggedIn: boolean;
  userInfo: { email: string; points: number } | null;
  onLoginClick: () => void;
  onLogout: () => void;
}

const AppShell: React.FC<AppShellProps> = ({
  isLoggedIn,
  userInfo,
  onLoginClick,
  onLogout,
}) => {
  const navigate = useNavigate();

  const handleGenerate = () => {
    navigate('/');
    // Scroll to top and focus on composer
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Desktop: Three-column layout */}
      <div className="hidden md:flex max-w-[1440px] mx-auto">
        {/* Left Nav - Fixed/Sticky */}
        <aside className="w-[280px] shrink-0">
          <div className="fixed top-0 h-screen w-[280px] overflow-y-auto border-r border-gray-200 bg-white">
            <LeftNav
              isLoggedIn={isLoggedIn}
              userInfo={userInfo}
              onLoginClick={onLoginClick}
              onLogout={onLogout}
            />
          </div>
        </aside>

        {/* Main Column - Scrollable */}
        <main className="flex-1 min-w-0 max-w-[680px] border-r border-gray-200 bg-white min-h-screen">
          <Outlet />
        </main>

        {/* Right Sidebar - Fixed/Sticky */}
        <aside className="w-[360px] shrink-0">
          <div className="fixed top-0 h-screen w-[360px] overflow-y-auto bg-gray-50 p-4">
            <RightSidebar
              isLoggedIn={isLoggedIn}
              userInfo={userInfo}
              onLogin={onLoginClick}
              onLogout={onLogout}
              onGenerate={handleGenerate}
            />
          </div>
        </aside>
      </div>

      {/* Mobile: Single column with bottom nav */}
      <div className="md:hidden">
        <main className="pb-16">
          <Outlet />
        </main>
        <MobileNav isLoggedIn={isLoggedIn} />
      </div>
    </div>
  );
};

export default AppShell;
