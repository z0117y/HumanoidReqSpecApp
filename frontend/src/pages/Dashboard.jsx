import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Users, Settings2, X, Search, Filter, RotateCcw, Shield, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../supabaseClient';
import { getProjectSlug } from '../utils/slugUtils';

export default function Dashboard() {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState(null);

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All'); // 'All', 'Draft', 'In Progress', 'Completed'
  const [roleFilter, setRoleFilter] = useState('All'); // 'All', 'Project Leader', 'Project Member'

  const fetchProjects = async () => {
    try {
      setLoading(true);
      setDbError(null);

      // Query with 6s timeout guard so it doesn't hang indefinitely
      const queryPromise = supabase
        .from('projects')
        .select('*, project_members(*)')
        .order('created_at', { ascending: false });

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Connection timed out. Your Supabase project may be paused or unreachable.')), 15000)
      );

      const { data, error } = await Promise.race([queryPromise, timeoutPromise]);

      if (error) throw error;

      // Filter projects where current user is creator OR an invited team member
      const userProjects = (data || []).filter(p => {
        const isCreator = (p.created_by === user?.id) || 
                          (user?.email && p.written_by && p.written_by.toLowerCase().includes(user.email.split('@')[0].toLowerCase()));
        const isMember = p.project_members?.some(m => m.user_id === user?.id);
        return isCreator || isMember;
      });

      const mapped = userProjects.map(p => {
        const matchedMember = p.project_members?.find(m => m.user_id === user?.id);
        const isCreator = (p.created_by === user?.id) || 
                          (user?.email && p.written_by && p.written_by.toLowerCase().includes(user.email.split('@')[0].toLowerCase()));
        const role = isCreator ? 'Project Leader' : (matchedMember?.role === 'Leader' ? 'Project Leader' : 'Project Member');
        
        const hasCreator = p.project_members?.some(m => m.user_id === p.created_by);
        const memberCount = (p.project_members || []).length + (hasCreator ? 0 : 1);
        const slug = getProjectSlug(p, data || userProjects);

        return {
          _id: p.project_id,
          slug: slug,
          name: p.project_name,
          humanoidName: p.humanoid_name,
          status: p.status || 'Draft',
          members: memberCount,
          role: role,
          selectedReqTypes: p.active_req_types || []
        };
      });
      setProjects(mapped);
    } catch (err) {
      console.error('Error fetching projects:', err);
      setDbError(err.message || 'Failed to connect to database.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchProjects();
    }
  }, [user]);

  // Dynamic Filter Computations
  const filteredProjects = useMemo(() => {
    return projects.filter(proj => {
      const matchesSearch = !searchQuery.trim() || 
        proj.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        (proj.humanoidName && proj.humanoidName.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === 'All' || proj.status === statusFilter;
      const matchesRole = roleFilter === 'All' || proj.role === roleFilter;

      return matchesSearch && matchesStatus && matchesRole;
    });
  }, [projects, searchQuery, statusFilter, roleFilter]);

  const hasActiveFilters = searchQuery.trim() !== '' || statusFilter !== 'All' || roleFilter !== 'All';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('All');
    setRoleFilter('All');
  };

  // Status & Role counts for quick tags
  const counts = useMemo(() => {
    return {
      all: projects.length,
      draft: projects.filter(p => p.status === 'Draft').length,
      inProgress: projects.filter(p => p.status === 'In Progress').length,
      completed: projects.filter(p => p.status === 'Completed').length,
      leader: projects.filter(p => p.role === 'Project Leader').length,
      member: projects.filter(p => p.role === 'Project Member').length,
    };
  }, [projects]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-3xl font-bold text-slate-800 dark:text-white tracking-tight">Active Projects</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Manage and collaborate on your humanoid robot specifications.</p>
        </div>
        <Link 
          to="/create-project"
          className="inline-flex items-center justify-center px-6 py-2.5 bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white rounded-full transition-all duration-300 font-semibold text-sm shadow-md hover:shadow-lg transform hover:-translate-y-0.5 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 mr-2" />
          Create Project
        </Link>
      </div>

      {/* DB Error Notification */}
      {dbError && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-amber-800 flex items-start justify-between shadow-sm">
          <div>
            <h4 className="font-semibold text-amber-900">Database Connection Issue</h4>
            <p className="text-sm mt-1 text-amber-700">
              {dbError}
            </p>
            <p className="text-xs text-amber-600 mt-2">
              💡 <strong>Tip:</strong> If using Supabase Free Tier, your project may have been <strong>paused</strong> due to inactivity. Check your <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer" className="underline font-bold">Supabase Dashboard</a> and click "Restore project".
            </p>
          </div>
          <button 
            onClick={fetchProjects}
            className="ml-4 px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shadow-sm transition shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Filters Toolbar */}
      {!loading && projects.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3.5 transition-colors">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input 
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search project name or humanoid robot..."
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-10 pr-9 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-1 cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter Dropdowns & Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Project Status Filter */}
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1 text-xs">
                <span className="font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Filter className="w-3.5 h-3.5 text-indigo-500" />
                  Status:
                </span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="bg-transparent text-slate-800 dark:text-slate-100 font-bold focus:outline-none cursor-pointer py-1"
                >
                  <option value="All" className="dark:bg-slate-800">All Statuses ({counts.all})</option>
                  <option value="Draft" className="dark:bg-slate-800">Draft ({counts.draft})</option>
                  <option value="In Progress" className="dark:bg-slate-800">In Progress ({counts.inProgress})</option>
                  <option value="Completed" className="dark:bg-slate-800">Completed ({counts.completed})</option>
                </select>
              </div>

              {/* Project Role Filter */}
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1 text-xs">
                <span className="font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 text-indigo-500" />
                  Role:
                </span>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="bg-transparent text-slate-800 dark:text-slate-100 font-bold focus:outline-none cursor-pointer py-1"
                >
                  <option value="All" className="dark:bg-slate-800">All Roles ({counts.all})</option>
                  <option value="Project Leader" className="dark:bg-slate-800">Project Leader ({counts.leader})</option>
                  <option value="Project Member" className="dark:bg-slate-800">Project Member ({counts.member})</option>
                </select>
              </div>

              {/* Reset Filters Button */}
              {hasActiveFilters && (
                <button
                  onClick={resetFilters}
                  className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl transition cursor-pointer"
                  title="Reset all filters"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Quick Counter / Active Filters Indicator */}
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 font-medium">
              <span>Showing</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">{filteredProjects.length}</span>
              <span>of</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">{projects.length}</span>
              <span>projects</span>
            </div>
            {hasActiveFilters && (
              <div className="flex items-center gap-2">
                {statusFilter !== 'All' && (
                  <span className="bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md font-bold text-[11px] border border-indigo-100 dark:border-indigo-800">
                    Status: {statusFilter}
                  </span>
                )}
                {roleFilter !== 'All' && (
                  <span className="bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded-md font-bold text-[11px] border border-purple-100 dark:border-purple-800">
                    Role: {roleFilter}
                  </span>
                )}
                {searchQuery && (
                  <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-md font-bold text-[11px] border border-slate-200 dark:border-slate-700">
                    &quot;{searchQuery}&quot;
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Projects Grid */}
      {loading ? (
        <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-3">Loading projects from database...</p>
        </div>
      ) : projects.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-12 text-center text-slate-500 dark:text-slate-400 shadow-sm">
          <p className="font-semibold text-lg text-slate-700 dark:text-slate-200">No projects found</p>
          <p className="text-sm mt-1">Get started by creating a new humanoid specification project.</p>
        </div>
      ) : filteredProjects.length === 0 ? (
        /* Empty filtered state */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center text-slate-500 dark:text-slate-400 shadow-sm space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
            <Filter className="w-6 h-6" />
          </div>
          <p className="font-bold text-base text-slate-800 dark:text-slate-200">No projects match your current filters</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Try adjusting your status or role selection, or clear the search query to view all available projects.
          </p>
          <button
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 font-bold text-xs rounded-xl transition cursor-pointer border border-indigo-200 dark:border-indigo-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((proj) => (
            <div key={proj._id} className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm hover:shadow-xl hover:shadow-indigo-100/50 dark:hover:shadow-indigo-950/40 transition-all duration-300 p-6 flex flex-col border border-slate-100 dark:border-slate-800 group">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{proj.name}</h3>
                  <p className="text-sm text-slate-400 font-medium mt-1">{proj.humanoidName || 'No Humanoid Model'}</p>
                </div>
                {proj.role === 'Project Leader' ? (
                  <Link to={`/edit-project/${proj.slug || proj._id}`} className="p-2 bg-slate-50 dark:bg-slate-800 text-slate-400 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors" title="Edit Project">
                    <Settings2 className="w-5 h-5" />
                  </Link>
                ) : (
                  <div className="p-2 text-slate-300 dark:text-slate-600" title="Members cannot edit project details">
                    <Settings2 className="w-5 h-5" />
                  </div>
                )}
              </div>
              
              <div className="flex gap-2 mb-6 flex-wrap">
                <span className={`px-3 py-1 text-xs font-bold uppercase tracking-wider rounded-full ${proj.role === 'Project Leader' ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800' : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'}`}>
                  {proj.role}
                </span>
                <span className={`px-3 py-1 text-xs font-bold uppercase tracking-wider rounded-full ${
                  proj.status === 'In Progress' ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800' :
                  proj.status === 'Draft' ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700' :
                  proj.status === 'Completed' ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' :
                  'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}>
                  {proj.status || 'Draft'}
                </span>
              </div>

              <div className="flex-1"></div>
              
              <div className="flex items-center justify-between pt-5 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400">
                <div className="flex items-center font-medium">
                  <Users className="w-4 h-4 mr-2 text-slate-400" />
                  {proj.members} members
                </div>
                <Link to={`/project/${proj.slug || proj._id}`} className="text-indigo-600 dark:text-indigo-400 font-bold hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline flex items-center transition-colors">
                  Manage Workspace <span className="ml-1 opacity-0 group-hover:opacity-100 transform -translate-x-2 group-hover:translate-x-0 transition-all">→</span>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

