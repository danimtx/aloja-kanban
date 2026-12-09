import type { ReactNode } from 'react';

interface DashboardLayoutProps {
  sidebar: ReactNode;
  topbar: ReactNode;
  overlay?: ReactNode;
  mobileMenuOpen: boolean;
  onCloseMobileMenu: () => void;
  children: ReactNode;
}

export function DashboardLayout({
  sidebar,
  topbar,
  overlay,
  mobileMenuOpen,
  onCloseMobileMenu,
  children,
}: DashboardLayoutProps) {
  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#0d0d0f] text-[#f4f4f5]">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block">{sidebar}</div>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            onClick={onCloseMobileMenu}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebar}</div>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        {topbar}
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {children}
        </main>
        {overlay}
      </div>
    </div>
  );
}
