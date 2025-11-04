import { useQuery } from '@tanstack/react-query';
import { Bot, FileText, Calendar, UserCheck, TrendingUp, Activity, Clock, CheckCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { agentsService } from '@/services/api';
import { motion } from 'framer-motion';

export const AgentDashboard = () => {
  const { data: screeningResults } = useQuery({
    queryKey: ['screening-results'],
    queryFn: () => agentsService.getScreeningResults(),
  });

  const { data: scheduledMeetings } = useQuery({
    queryKey: ['scheduled-meetings'],
    queryFn: () => agentsService.getScheduledMeetings(),
  });

  const stats = {
    resumesScreened: screeningResults?.data?.length || 0,
    meetingsScheduled: scheduledMeetings?.data?.length || 0,
    avgScreeningScore: screeningResults?.data 
      ? Math.round(screeningResults.data.reduce((acc: number, r: any) => acc + (r.score?.overall_score || 0), 0) / screeningResults.data.length)
      : 0,
    highScoreCandidates: screeningResults?.data?.filter((r: any) => (r.score?.overall_score || 0) >= 80).length || 0,
  };

  const recentScreenings = screeningResults?.data?.slice(0, 5) || [];
  const upcomingMeetings = scheduledMeetings?.data?.filter((m: any) => m.Status === 'Scheduled').slice(0, 5) || [];

  return (
    <div className="p-6 space-y-6 bg-gradient-to-br from-slate-50 via-white to-slate-50 min-h-screen">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="bg-gradient-to-br from-primary-500 to-blue-600 p-3 rounded-lg">
            <Bot className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary-600 to-blue-600 bg-clip-text text-transparent">
              Agent Dashboard
            </h1>
            <p className="text-slate-600 mt-1">Monitor and manage AI-powered HR agents</p>
          </div>
        </div>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="border-0 shadow-md hover:shadow-lg transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600 mb-1">Resumes Screened</p>
                <p className="text-3xl font-bold text-slate-900">{stats.resumesScreened}</p>
              </div>
              <div className="bg-blue-500 p-3 rounded-lg">
                <FileText className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-md hover:shadow-lg transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600 mb-1">Meetings Scheduled</p>
                <p className="text-3xl font-bold text-slate-900">{stats.meetingsScheduled}</p>
              </div>
              <div className="bg-green-500 p-3 rounded-lg">
                <Calendar className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-md hover:shadow-lg transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600 mb-1">Avg Score</p>
                <p className="text-3xl font-bold text-slate-900">{stats.avgScreeningScore}</p>
              </div>
              <div className="bg-purple-500 p-3 rounded-lg">
                <TrendingUp className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-md hover:shadow-lg transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600 mb-1">High Score Candidates</p>
                <p className="text-3xl font-bold text-slate-900">{stats.highScoreCandidates}</p>
              </div>
              <div className="bg-amber-500 p-3 rounded-lg">
                <CheckCircle className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Screenings */}
        <Card className="border-0 shadow-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary-500" />
              Recent Resume Screenings
            </CardTitle>
          </CardHeader>
          <CardContent>
            {recentScreenings.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <FileText className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>No screenings yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentScreenings.map((screening: any, idx: number) => (
                  <div key={idx} className="border border-slate-200 rounded-lg p-4 hover:bg-slate-50 transition-colors">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="font-semibold">{screening.candidate_name || 'Unknown'}</p>
                        <p className="text-xs text-slate-500">Job: {screening.job_id}</p>
                      </div>
                      <Badge
                        className={
                          (screening.score?.overall_score || 0) >= 80
                            ? 'bg-green-500'
                            : (screening.score?.overall_score || 0) >= 60
                            ? 'bg-yellow-500'
                            : 'bg-red-500'
                        }
                      >
                        {screening.score?.overall_score || 0}/100
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                      <span>Recommendation: {screening.score?.recommendation?.toUpperCase() || 'N/A'}</span>
                      {screening.screening_date && (
                        <>
                          <span>•</span>
                          <span>{new Date(screening.screening_date).toLocaleDateString()}</span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Meetings */}
        <Card className="border-0 shadow-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary-500" />
              Upcoming Meetings
            </CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingMeetings.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <Calendar className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>No upcoming meetings</p>
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingMeetings.map((meeting: any, idx: number) => (
                  <div key={idx} className="border border-slate-200 rounded-lg p-4 hover:bg-slate-50 transition-colors">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="font-semibold">{meeting.Subject || 'Meeting'}</p>
                        <p className="text-xs text-slate-500">{meeting.MeetingType || 'Interview'}</p>
                      </div>
                      <Badge variant="secondary">{meeting.Status}</Badge>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-slate-600">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{meeting.InterviewDate} at {meeting.InterviewTime}</span>
                      </div>
                      <span>{meeting.Duration} min</span>
                    </div>
                    {meeting.Participants && meeting.Participants.length > 0 && (
                      <div className="mt-2 text-xs text-slate-500">
                        Participants: {meeting.Participants.slice(0, 2).join(', ')}
                        {meeting.Participants.length > 2 && ` +${meeting.Participants.length - 2}`}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Agent Status */}
      <Card className="border-0 shadow-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary-500" />
            Agent Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-green-50 rounded-lg p-4 border border-green-200">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <span className="font-semibold text-green-900">Resume Screening</span>
              </div>
              <p className="text-sm text-green-700">Active - Ready to screen resumes</p>
            </div>

            <div className="bg-green-50 rounded-lg p-4 border border-green-200">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <span className="font-semibold text-green-900">Meeting Scheduler</span>
              </div>
              <p className="text-sm text-green-700">Active - Ready to schedule meetings</p>
            </div>

            <div className="bg-green-50 rounded-lg p-4 border border-green-200">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <span className="font-semibold text-green-900">Interview Coordinator</span>
              </div>
              <p className="text-sm text-green-700">Active - Managing interview workflows</p>
            </div>

            <div className="bg-green-50 rounded-lg p-4 border border-green-200">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <span className="font-semibold text-green-900">Document Generator</span>
              </div>
              <p className="text-sm text-green-700">Active - Generating HR documents</p>
            </div>

            <div className="bg-green-50 rounded-lg p-4 border border-green-200">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <span className="font-semibold text-green-900">Onboarding Automation</span>
              </div>
              <p className="text-sm text-green-700">Active - Managing onboarding workflows</p>
            </div>

            <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
              <div className="flex items-center gap-2 mb-2">
                <Activity className="w-5 h-5 text-blue-600" />
                <span className="font-semibold text-blue-900">Chatbot</span>
              </div>
              <p className="text-sm text-blue-700">Active - Enhanced with Q&A and logging</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

