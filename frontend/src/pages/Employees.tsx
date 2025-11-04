import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Plus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { employeeService } from '@/services/api';
import type { Employee } from '@/types/employee';

export const Employees = () => {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data: employeesData, isLoading } = useQuery({
    queryKey: ['employees', search, page],
    queryFn: () => employeeService.getAll({ search, page, limit: 20 }),
  });

  const employees = employeesData?.data || [];

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Employees</h1>
          <p className="text-slate-600 mt-1">Manage your workforce</p>
        </div>
        <Button>
          <Plus className="w-4 h-4 mr-2" />
          Add Employee
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-3 w-5 h-5 text-slate-400" />
        <Input
          placeholder="Search employees by name, ID, or department..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="pl-10"
        />
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="text-center py-12">
          <div className="text-slate-500">Loading employees...</div>
        </div>
      )}

      {/* Employee Grid */}
      {!isLoading && employees.length === 0 && (
        <div className="text-center py-12">
          <p className="text-slate-500">No employees found</p>
        </div>
      )}

      {!isLoading && employees.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {employees.map((emp: Employee) => (
              <Card
                key={emp.Employee_ID}
                className="hover:shadow-lg transition-shadow cursor-pointer"
              >
                <CardContent className="p-6">
                  <div className="flex flex-col items-center text-center space-y-3">
                    <div className="w-16 h-16 bg-primary-500 rounded-full flex items-center justify-center text-white text-2xl font-bold">
                      {emp.Name?.charAt(0)?.toUpperCase() || 'E'}
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg">{emp.Name || 'Unknown'}</h3>
                      <p className="text-sm text-slate-600">{emp.Position || 'N/A'}</p>
                    </div>
                    <Badge variant="secondary">{emp.Department || 'N/A'}</Badge>
                    <div className="text-xs text-slate-500">
                      ID: {emp.Employee_ID}
                    </div>
                    {emp.Salary && (
                      <div className="text-sm font-medium text-slate-700">
                        ${emp.Salary.toLocaleString()}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Pagination */}
          {employeesData?.pagination && employeesData.pagination.pages > 1 && (
            <div className="flex justify-center items-center space-x-2">
              <Button
                variant="outline"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                Previous
              </Button>
              <span className="text-sm text-slate-600">
                Page {page} of {employeesData.pagination.pages}
              </span>
              <Button
                variant="outline"
                onClick={() => setPage((p) => Math.min(employeesData.pagination.pages, p + 1))}
                disabled={page >= employeesData.pagination.pages}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

