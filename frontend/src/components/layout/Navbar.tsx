import { Bell, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

export const Navbar = () => {
  return (
    <div className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
      <div className="flex-1 max-w-md">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder="Search..."
            className="pl-10 w-full"
          />
        </div>
      </div>
      <div className="flex items-center space-x-4">
        <button className="relative p-2 hover:bg-slate-100 rounded-lg transition-colors">
          <Bell className="w-5 h-5 text-slate-600" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
        </button>
        <div className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center text-white font-semibold">
          A
        </div>
      </div>
    </div>
  );
};

