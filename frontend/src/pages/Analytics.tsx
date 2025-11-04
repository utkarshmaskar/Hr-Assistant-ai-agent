import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { analyticsService } from '@/services/api';

export const Analytics = () => {
  const { data: summary } = useQuery({
    queryKey: ['analytics-summary'],
    queryFn: () => analyticsService.getSummary(),
  });

  const { data: deptData } = useQuery({
    queryKey: ['department-distribution'],
    queryFn: () => analyticsService.getDepartmentDistribution(),
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Analytics</h1>
        <p className="text-slate-600 mt-1">HR insights and metrics</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold mb-4">Department Distribution</h3>
            {deptData?.data && deptData.data.length > 0 ? (
              <div className="space-y-2">
                {deptData.data.map((item: any) => (
                  <div key={item.department} className="flex justify-between items-center">
                    <span>{item.department}</span>
                    <span className="font-semibold">{item.count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-slate-400 py-8">No data available</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold mb-4">Summary Statistics</h3>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-slate-600">Total Employees</span>
                <span className="font-semibold">{summary?.data?.totalEmployees || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Average Salary</span>
                <span className="font-semibold">${summary?.data?.avgSalary || 0}k</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Attrition Rate</span>
                <span className="font-semibold">{summary?.data?.attritionRate || 0}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">High Risk Employees</span>
                <span className="font-semibold text-red-600">{summary?.data?.highRiskCount || 0}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

