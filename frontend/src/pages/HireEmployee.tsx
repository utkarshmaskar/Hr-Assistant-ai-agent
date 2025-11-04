import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Upload, FileText, Calendar, CheckCircle, AlertCircle, TrendingUp, UserPlus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { agentsService, jobsService } from '@/services/api';
import { motion } from 'framer-motion';

interface ScreeningResult {
  score: {
    overall_score: number;
    recommendation: string;
    strengths: string[];
    weaknesses: string[];
    missing_skills: string[];
    reason: string;
  };
  candidate_data: {
    name: string;
    email: string;
    skills: string[];
    experience_years: number;
  };
}

export const HireEmployee = () => {
  const queryClient = useQueryClient();
  const [resumeText, setResumeText] = useState('');
  const [jobId, setJobId] = useState('');
  const [jobInfo, setJobInfo] = useState<any | null>(null);
  const [screeningResult, setScreeningResult] = useState<ScreeningResult | null>(null);
  const [isScreening, setIsScreening] = useState(false);
  const [scheduleQuery, setScheduleQuery] = useState('');
  const [isScheduling, setIsScheduling] = useState(false);
  const [meetingResult, setMeetingResult] = useState<any>(null);

  // Fetch available jobs
  const { data: jobsData, isLoading: jobsLoading } = useQuery({
    queryKey: ['jobs-list'],
    queryFn: () => jobsService.listIds(),
  });

  const jobs = jobsData?.data || [];

  useEffect(() => {
    const selected = jobs.find((j: any) => j.job_id === jobId);
    setJobInfo(selected || null);
    let cancelled = false;
    async function fetchDetails() {
      try {
        if (jobId) {
          const resp = await jobsService.getById(jobId);
          if (!cancelled && resp?.data) {
            setJobInfo({ ...(selected || {}), ...resp.data });
          }
        }
      } catch (_) {
        // ignore; fallback to list info
      }
    }
    if (jobId) fetchDetails();
    return () => { cancelled = true; };
  }, [jobId, jobs]);

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Read file content
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      setResumeText(text);
    };
    reader.readAsText(file);
  };

  const handleScreenResume = async () => {
    if (!resumeText || !jobId) {
      alert('Please upload a resume and select a job');
      return;
    }

    setIsScreening(true);
    setScreeningResult(null); // Clear previous results
    try {
      const result = await agentsService.screenResume(resumeText, jobId);
      
      // Check for error in response
      if (result.data && result.data.error) {
        alert('Screening failed: ' + result.data.error);
        setIsScreening(false);
        return;
      }
      
      if (result.success && result.data) {
        // Ensure the data structure matches expected format
        if (result.data.score && result.data.candidate_data) {
          setScreeningResult(result.data);
        } else {
          console.error('Unexpected response structure:', result);
          alert('Screening completed but received unexpected data format. Check console for details.');
        }
      } else if (result.success === false) {
        // Backend returned an error
        alert('Screening failed: ' + (result.message || 'Unknown error'));
      } else {
        alert('Screening failed: ' + (result.message || 'Unknown error'));
      }
    } catch (error: any) {
      console.error('Error screening resume:', error);
      alert('Error screening resume: ' + (error.response?.data?.detail || error.message || 'Unknown error'));
    } finally {
      setIsScreening(false);
    }
  };

  const handleScheduleMeeting = async () => {
    if (!scheduleQuery) {
      alert('Please enter meeting details');
      return;
    }

    setIsScheduling(true);
    try {
      // Extract email from screening result if available
      const participants = screeningResult?.candidate_data?.email 
        ? [screeningResult.candidate_data.email, 'hr@company.com']
        : ['hr@company.com'];

      const result = await agentsService.scheduleMeeting(scheduleQuery, participants);
      if (result.success && result.data) {
        setMeetingResult(result.data.meeting);
        setScheduleQuery(''); // Clear input
      } else {
        alert('Scheduling failed: ' + (result.message || 'Unknown error'));
      }
    } catch (error: any) {
      alert('Error scheduling meeting: ' + (error.message || 'Unknown error'));
    } finally {
      setIsScheduling(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600 bg-green-50';
    if (score >= 60) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  };

  const getRecommendationColor = (rec: string) => {
    if (rec.toLowerCase() === 'hire') return 'bg-green-500';
    if (rec.toLowerCase() === 'maybe') return 'bg-yellow-500';
    return 'bg-red-500';
  };

  return (
    <div className="p-6 space-y-6 bg-gradient-to-br from-slate-50 via-white to-slate-50 min-h-screen">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6"
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="bg-primary-500 p-3 rounded-lg">
            <UserPlus className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary-600 to-blue-600 bg-clip-text text-transparent">
              Hire New Employee
            </h1>
            <p className="text-slate-600 mt-1">Streamlined hiring process with AI-powered screening</p>
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Resume Upload & Screening */}
        <div className="space-y-6">
          {/* Step 1: Upload Resume */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="border-0 shadow-md hover:shadow-lg transition-shadow">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-primary-500" />
                  Step 1: Upload & Review Resume
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Select Job
                  </label>
                  {jobsLoading ? (
                    <div className="text-sm text-slate-500 mb-4">Loading jobs...</div>
                  ) : jobs && jobs.length > 0 ? (
                    <>
                      <select
                        value={jobId}
                        onChange={(e) => setJobId(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 mb-2"
                      >
                        <option value="">-- Select a Job --</option>
                        {jobs.map((job: any) => (
                          <option key={job.job_id} value={job.job_id}>
                            {job.job_id} — {job.position} ({job.department})
                          </option>
                        ))}
                      </select>
                      {jobInfo && (
                        <div className="text-xs text-slate-600 mb-3">
                          <div><span className="font-medium">Position:</span> {jobInfo.Position || jobInfo.position}</div>
                          <div><span className="font-medium">Department:</span> {jobInfo.Department || jobInfo.department}</div>
                          {Array.isArray(jobInfo.RequiredSkills) && jobInfo.RequiredSkills.length > 0 && (
                            <div className="mt-1"><span className="font-medium">Required Skills:</span> {jobInfo.RequiredSkills.slice(0,5).join(', ')}{jobInfo.RequiredSkills.length>5?'…':''}</div>
                          )}
                          {jobInfo.Status && (
                            <div><span className="font-medium">Status:</span> {jobInfo.Status}</div>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-xs text-amber-600 mb-4 space-y-2">
                      <div>No jobs found in database. Please add jobs first.</div>
                      <Button
                        variant="outline"
                        onClick={async () => {
                          try {
                            await jobsService.seedBasic();
                            await queryClient.invalidateQueries({ queryKey: ['jobs-list'] });
                          } catch (e) {
                            alert('Failed to seed sample jobs. Check server logs.');
                          }
                        }}
                      >
                        Seed sample jobs
                      </Button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Resume Upload
                  </label>
                  <div className="border-2 border-dashed border-slate-300 rounded-lg p-6 text-center hover:border-primary-500 transition-colors">
                    <input
                      type="file"
                      accept=".txt,.pdf,.doc,.docx"
                      onChange={handleResumeUpload}
                      className="hidden"
                      id="resume-upload"
                    />
                    <label
                      htmlFor="resume-upload"
                      className="cursor-pointer flex flex-col items-center"
                    >
                      <Upload className="w-10 h-10 text-slate-400 mb-2" />
                      <p className="text-sm text-slate-600">
                        Click to upload resume or drag and drop
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        TXT, PDF, DOC, DOCX (Max 5MB)
                      </p>
                    </label>
                  </div>
                </div>

                {resumeText && (
                  <div className="bg-slate-50 rounded-lg p-4 max-h-48 overflow-y-auto">
                    <p className="text-xs text-slate-600 font-medium mb-2">Resume Preview:</p>
                    <p className="text-sm text-slate-700 whitespace-pre-wrap">
                      {resumeText.substring(0, 500)}...
                    </p>
                  </div>
                )}

                <Button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    handleScreenResume();
                  }}
                  disabled={!resumeText || !jobId || isScreening}
                  className="w-full"
                >
                  {isScreening ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Screening...
                    </>
                  ) : (
                    <>
                      <TrendingUp className="w-4 h-4 mr-2" />
                      Screen Resume
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </motion.div>

          {/* Step 2: Screening Results */}
          {screeningResult && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <Card className="border-0 shadow-md bg-gradient-to-br from-white to-blue-50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-green-500" />
                    Screening Results
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Overall Score */}
                  <div className="text-center p-6 bg-white rounded-lg">
                    <div className={`inline-flex items-center justify-center w-24 h-24 rounded-full ${getScoreColor(screeningResult.score.overall_score)} mb-4`}>
                      <span className="text-3xl font-bold">
                        {screeningResult.score.overall_score}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 mb-2">Overall Score</p>
                    <Badge className={getRecommendationColor(screeningResult.score.recommendation)}>
                      {screeningResult.score.recommendation.toUpperCase()}
                    </Badge>
                  </div>

                  {/* Candidate Info */}
                  {screeningResult.candidate_data && (
                    <div className="bg-white rounded-lg p-4">
                      <h4 className="font-semibold text-slate-900 mb-2">Candidate Information</h4>
                      <div className="space-y-1 text-sm">
                        <p><span className="font-medium">Name:</span> {screeningResult.candidate_data.name || 'N/A'}</p>
                        <p><span className="font-medium">Email:</span> {screeningResult.candidate_data.email || 'N/A'}</p>
                        <p><span className="font-medium">Experience:</span> {screeningResult.candidate_data.experience_years || 0} years</p>
                        {screeningResult.candidate_data.skills && (
                          <div>
                            <span className="font-medium">Skills:</span>
                            <div className="flex flex-wrap gap-2 mt-1">
                              {screeningResult.candidate_data.skills.slice(0, 5).map((skill, idx) => (
                                <Badge key={idx} variant="outline">{skill}</Badge>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Strengths */}
                  {screeningResult.score.strengths && screeningResult.score.strengths.length > 0 && (
                    <div className="bg-green-50 rounded-lg p-4">
                      <h4 className="font-semibold text-green-900 mb-2 flex items-center gap-2">
                        <CheckCircle className="w-4 h-4" />
                        Strengths
                      </h4>
                      <ul className="list-disc list-inside space-y-1 text-sm text-green-800">
                        {screeningResult.score.strengths.map((strength, idx) => (
                          <li key={idx}>{strength}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Missing Skills */}
                  {screeningResult.score.missing_skills && screeningResult.score.missing_skills.length > 0 && (
                    <div className="bg-amber-50 rounded-lg p-4">
                      <h4 className="font-semibold text-amber-900 mb-2 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4" />
                        Missing Skills
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {screeningResult.score.missing_skills.map((skill, idx) => (
                          <Badge key={idx} variant="outline" className="bg-white">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Reason */}
                  <div className="bg-slate-50 rounded-lg p-4">
                    <h4 className="font-semibold text-slate-900 mb-2">Evaluation Reason</h4>
                    <p className="text-sm text-slate-700">{screeningResult.score.reason || 'N/A'}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </div>

        {/* Right Column: Schedule Meeting */}
        <div className="space-y-6">
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Card className="border-0 shadow-md hover:shadow-lg transition-shadow">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-primary-500" />
                  Step 2: Schedule Interview
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Meeting Details
                  </label>
                  <Input
                    placeholder="e.g., Schedule interview tomorrow at 2 PM"
                    value={scheduleQuery}
                    onChange={(e) => setScheduleQuery(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleScheduleMeeting()}
                  />
                  <p className="text-xs text-slate-500 mt-2">
                    You can use natural language: "Schedule interview tomorrow at 2 PM"
                  </p>
                </div>

                {screeningResult?.candidate_data?.email && (
                  <div className="bg-blue-50 rounded-lg p-3 text-sm text-blue-800">
                    Candidate email will be automatically added: {screeningResult.candidate_data.email}
                  </div>
                )}

                <Button
                  onClick={handleScheduleMeeting}
                  disabled={!scheduleQuery || isScheduling}
                  className="w-full"
                >
                  {isScheduling ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Scheduling...
                    </>
                  ) : (
                    <>
                      <Calendar className="w-4 h-4 mr-2" />
                      Schedule Meeting
                    </>
                  )}
                </Button>

                {/* Meeting Result */}
                {meetingResult && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-green-50 rounded-lg p-4 border border-green-200"
                  >
                    <h4 className="font-semibold text-green-900 mb-2 flex items-center gap-2">
                      <CheckCircle className="w-5 h-5" />
                      Meeting Scheduled Successfully!
                    </h4>
                    <div className="space-y-1 text-sm text-green-800">
                      <p><span className="font-medium">Date:</span> {meetingResult.InterviewDate}</p>
                      <p><span className="font-medium">Time:</span> {meetingResult.InterviewTime}</p>
                      <p><span className="font-medium">Duration:</span> {meetingResult.Duration} minutes</p>
                      <p className="text-xs text-green-700 mt-2">
                        All participants have been notified via email.
                      </p>
                    </div>
                  </motion.div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Quick Actions */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <Card className="border-0 shadow-md bg-gradient-to-br from-slate-50 to-white">
              <CardHeader>
                <CardTitle className="text-lg">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => {
                    setScheduleQuery('Schedule interview tomorrow at 10 AM');
                  }}
                >
                  📅 Tomorrow 10 AM
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => {
                    setScheduleQuery('Schedule interview next week Monday at 2 PM');
                  }}
                >
                  📅 Next Monday 2 PM
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => {
                    setScheduleQuery('Schedule interview for this Friday at 3 PM');
                  }}
                >
                  📅 This Friday 3 PM
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

