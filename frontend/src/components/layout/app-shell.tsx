'use client';

import { NavLinks } from './nav-links';
import { BarChart3 } from 'lucide-react';
import { Separator } from '@/components/ui/separator';

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-col border-r bg-sidebar md:flex">
        <div className="flex h-14 items-center gap-2 px-4">
          <BarChart3 className="h-6 w-6 text-primary" />
          <span className="text-lg font-bold tracking-tight">LOTL Speed</span>
        </div>
        <Separator />
        <div className="flex-1 px-3 py-4">
          <NavLinks />
        </div>
        <div className="border-t px-4 py-3">
          <p className="text-xs text-muted-foreground">
            Engineering Speed Dashboard
          </p>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Mobile header */}
        <header className="flex h-14 items-center gap-2 border-b px-4 md:hidden">
          <BarChart3 className="h-5 w-5 text-primary" />
          <span className="font-bold">LOTL Speed</span>
        </header>

        {/* Mobile nav */}
        <nav className="flex gap-1 overflow-x-auto border-b px-2 py-1 md:hidden">
          <NavLinks mobile />
        </nav>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
