/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const TaskContext = createContext();

export const BOARD_COLUMNS = [
  { id: 'backlog', title: 'Backlog', accent: 'bg-zinc-400' },
  { id: 'todo', title: 'To Do', accent: 'bg-blue-500' },
  { id: 'in_progress', title: 'In Progress', accent: 'bg-amber-500' },
  { id: 'review', title: 'Review', accent: 'bg-violet-500' },
  { id: 'done', title: 'Done', accent: 'bg-emerald-500' }
];

const initialState = {
  tasks: [],
  recentLogs: [],
  searchQuery: '',
  filters: { priority: 'all', assignedToMe: false, sortBy: 'newest' },
  theme: 'system',
  orgMembers: [],
  activePresence: [],
  orgName: null
};

export const ROLES = Object.freeze({
  ADMIN: 'admin',
  MANAGER: 'manager',
  EMPLOYEE: 'employee',
});

export function canManageOrganization(role) {
  return role === ROLES.ADMIN;
}

export function canAssignTasks(role) {
  return role === ROLES.ADMIN || role === ROLES.MANAGER;
}

export function canUpdateTask(task, profile) {
  if (!profile || !task) return false;
  if (canAssignTasks(profile.role)) return true;
  return task.assigned_to === profile.username || task.assignedTo === profile.username;
}

function taskReducer(state, action) {
  switch (action.type) {
    case 'SET_TASKS':
      return { ...state, tasks: action.payload };

    case 'CREATE_TASK': {
      const exists = state.tasks.some(t => t.id === action.payload.id);
      if (exists) return state;
      return { ...state, tasks: [action.payload, ...state.tasks] };
    }

    case 'EDIT_TASK':
      return {
        ...state,
        tasks: state.tasks.map(task => (task.id === action.payload.id ? { ...task, ...action.payload } : task))
      };

    case 'UPDATE_TASK_STATUS':
      return {
        ...state,
        tasks: state.tasks.map(task =>
          task.id === action.payload.id ? { ...task, status: action.payload.newStatus } : task
        )
      };

    case 'DELETE_TASK':
      return {
        ...state,
        tasks: state.tasks.filter(task => task.id !== action.payload.id)
      };

    case 'SET_RECENT_LOGS':
      return { ...state, recentLogs: action.payload };

    case 'ADD_RECENT_LOG': {
      const exists = state.recentLogs.some(log => log.id === action.payload.id);
      if (exists) return state;
      return { ...state, recentLogs: [action.payload, ...state.recentLogs].slice(0, 60) };
    }

    case 'SET_SEARCH_QUERY':
      return { ...state, searchQuery: action.payload };

    case 'SET_FILTERS':
      return { ...state, filters: { ...state.filters, ...action.payload } };

    case 'RESET_FILTERS':
      return { ...state, searchQuery: '', filters: { priority: 'all', assignedToMe: false, sortBy: 'newest' } };

    case 'SET_THEME':
      return { ...state, theme: action.payload };

    case 'SET_ORG_MEMBERS':
      return { ...state, orgMembers: action.payload };

    case 'UPDATE_ORG_MEMBER_ROLE':
      return {
        ...state,
        orgMembers: state.orgMembers.map(member =>
          member.id === action.payload.id ? { ...member, role: action.payload.role } : member
        )
      };

    case 'SET_PRESENCE':
      return { ...state, activePresence: action.payload };

    case 'SET_ORG_NAME':
      return { ...state, orgName: action.payload };

    case 'RESET_WORKSPACE':
      return {
        ...initialState,
        theme: state.theme
      };

    default:
      return state;
  }
}

export function TaskProvider({ children }) {
  const [state, dispatch] = useReducer(taskReducer, initialState);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadedOrgId, setLoadedOrgId] = useState(null);
  const [toasts, setToasts] = useState([]);
  const signingUpRef = useRef(false);

  const dismissToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts(prev => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3600);
  }, []);

  // Theme Initializer
  useEffect(() => {
    const savedTheme = localStorage.getItem('synapse_theme');
    dispatch({
      type: 'SET_THEME',
      payload: ['light', 'dark', 'system'].includes(savedTheme) ? savedTheme : 'system'
    });
  }, []);

  useEffect(() => {
    const root = window.document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      root.classList.add('theme-switching');
      root.classList.toggle('dark', state.theme === 'dark' || (state.theme === 'system' && mediaQuery.matches));
      void root.offsetHeight;
      requestAnimationFrame(() => {
        root.classList.remove('theme-switching');
      });
    };

    applyTheme();
    mediaQuery.addEventListener('change', applyTheme);
    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, [state.theme]);

  // User Profile Loader with Retry
  const fetchUserProfile = useCallback(async (uid) => {
    if (!uid) return null;

    const queryProfile = async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', uid)
        .maybeSingle();
      return { data, error };
    };

    try {
      const delays = [0, 700, 1500];
      for (const delay of delays) {
        if (delay > 0) {
          await new Promise(resolve => setTimeout(resolve, delay));
        }
        const { data, error } = await queryProfile();
        if (!error && data) {
          setProfile(data);
          return data;
        }
      }

      if (signingUpRef.current) {
        return null;
      }

      const { data: authData } = await supabase.auth.getUser();
      const authUser = authData?.user;
      if (authUser && authUser.id === uid) {
        const fallbackProfile = {
          id: uid,
          username: authUser.user_metadata?.display_name || authUser.email?.split('@')[0] || 'User',
          role: 'employee',
          org_id: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };

        const { data: createdProfile, error: createError } = await supabase
          .from('profiles')
          .upsert([fallbackProfile])
          .select()
          .maybeSingle();

        if (!createError && createdProfile) {
          setProfile(createdProfile);
          return createdProfile;
        }

        setProfile(fallbackProfile);
        return fallbackProfile;
      }

      setProfile(null);
      return null;
    } catch (error) {
      console.error('Failed to load user profile:', error.message);
      setProfile(null);
      return null;
    }
  }, []);

  const refreshProfile = useCallback(async (uidOverride) => {
    const targetId = uidOverride || user?.id;
    if (!targetId) return null;
    return fetchUserProfile(targetId);
  }, [user, fetchUserProfile]);

  const setSigningUp = useCallback((value) => {
    signingUpRef.current = Boolean(value);
  }, []);

  // Auth Session Setup
  useEffect(() => {
    let isMounted = true;

    const initializeSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (session && isMounted) {
          setUser(session.user);
          await fetchUserProfile(session.user.id);
        }
      } catch (error) {
        console.error('Session initialization failed:', error.message);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    initializeSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      (async () => {
        try {
          if (session) {
            setUser(session.user);
            if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
              await fetchUserProfile(session.user.id);
            }
          } else {
            setUser(null);
            setProfile(null);
            setLoadedOrgId(null);
            dispatch({ type: 'RESET_WORKSPACE' });
          }
        } catch (err) {
          console.error('Auth state update error:', err.message);
        } finally {
          if (isMounted) setLoading(false);
        }
      })();
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [fetchUserProfile]);

  const orgId = profile?.org_id || null;
  const operatorName = profile?.username || user?.email || 'Unknown';
  const presenceKey = profile?.username || user?.email || 'Unknown User';
  const profileRole = profile?.role || 'employee';
  const profileId = profile?.id || null;

  // Fetch Tasks from Normalized Tasks Table
  const fetchTasks = useCallback(async (targetOrgId) => {
    const resolvedOrgId = targetOrgId || orgId;
    if (!resolvedOrgId) return;

    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('org_id', resolvedOrgId)
      .or('is_deleted.is.null,is_deleted.eq.false')
      .order('created_at', { ascending: false });

    if (!error && data) {
      dispatch({ type: 'SET_TASKS', payload: data });
    } else if (error) {
      console.error('Failed to load tasks:', error.message);
    }
  }, [orgId]);

  // Sync Organization, Members, Metadata, Logs & Realtime Channels
  useEffect(() => {
    if (!orgId) return;
    let isMounted = true;

    const fetchOrgMembers = async () => {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('org_id', orgId);
      if (data && isMounted) {
        dispatch({ type: 'SET_ORG_MEMBERS', payload: data });
      }
    };

    const fetchOrganizationMetadata = async () => {
      const { data, error } = await supabase
        .from('organizations')
        .select('name')
        .eq('id', orgId)
        .maybeSingle();
      if (!error && data && isMounted) {
        dispatch({ type: 'SET_ORG_NAME', payload: data.name || null });
      }
    };

    const fetchRecentLogs = async () => {
      const { data, error } = await supabase
        .from('task_logs')
        .select('*')
        .eq('org_id', orgId)
        .order('created_at', { ascending: false })
        .limit(60);
      if (!error && data && isMounted) {
        dispatch({ type: 'SET_RECENT_LOGS', payload: data });
      }
    };

    Promise.all([
      fetchTasks(orgId),
      fetchOrgMembers(),
      fetchOrganizationMetadata(),
      fetchRecentLogs()
    ]).finally(() => {
      if (isMounted) setLoadedOrgId(orgId);
    });

    const channel = supabase.channel(`org_realtime_${orgId}`, {
      config: { presence: { key: presenceKey } }
    });

    channel
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'tasks',
        filter: `org_id=eq.${orgId}`
      }, (payload) => {
        if (payload.new) {
          if (payload.new.is_deleted === true || payload.new.isDeleted === true) {
            dispatch({ type: 'DELETE_TASK', payload: { id: payload.new.id } });
          } else {
            dispatch({ type: 'CREATE_TASK', payload: payload.new });
          }
        }
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'tasks',
        filter: `org_id=eq.${orgId}`
      }, (payload) => {
        if (payload.new) {
          if (payload.new.is_deleted === true || payload.new.isDeleted === true) {
            dispatch({ type: 'DELETE_TASK', payload: { id: payload.new.id } });
          } else {
            dispatch({ type: 'EDIT_TASK', payload: payload.new });
          }
        }
      })
      .on('postgres_changes', {
        event: 'DELETE',
        schema: 'public',
        table: 'tasks',
        filter: `org_id=eq.${orgId}`
      }, (payload) => {
        if (payload.old) {
          dispatch({ type: 'DELETE_TASK', payload: { id: payload.old.id } });
        }
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'task_logs',
        filter: `org_id=eq.${orgId}`
      }, (payload) => {
        if (payload.new) {
          dispatch({ type: 'ADD_RECENT_LOG', payload: payload.new });
        }
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'organizations',
        filter: `id=eq.${orgId}`
      }, (payload) => {
        if (payload.new) {
          dispatch({ type: 'SET_ORG_NAME', payload: payload.new.name || null });
        }
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'profiles',
        filter: `org_id=eq.${orgId}`
      }, () => {
        fetchOrgMembers();
      })
      .on('presence', { event: 'sync' }, () => {
        const stateData = channel.presenceState();
        const activeUsers = Object.keys(stateData).map(key => ({
          name: key,
          metadata: stateData[key][0]
        }));
        dispatch({ type: 'SET_PRESENCE', payload: activeUsers });
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ online_at: new Date().toISOString(), role: profileRole });
        }
      });

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, [orgId, presenceKey, profileRole, fetchTasks]);

  const isWorkspaceHydrating = Boolean(orgId && loadedOrgId !== orgId);

  // Atomic Audit Log Action Handler
  const logTaskAction = useCallback(async (taskId, action, details) => {
    if (!orgId || !taskId) return null;
    try {
      const { data, error } = await supabase
        .from('task_logs')
        .insert([{
          task_id: taskId,
          org_id: orgId,
          action,
          details,
          operator: operatorName
        }])
        .select()
        .maybeSingle();

      if (error) {
        console.error('Task audit log insert failed:', error.message);
        return null;
      }

      if (data) {
        dispatch({ type: 'ADD_RECENT_LOG', payload: data });
      }
      return data;
    } catch (err) {
      console.error('Task audit log insert failed:', err.message);
      return null;
    }
  }, [orgId, operatorName]);

  // Task Status Transition
  const updateTaskStatus = async (taskId, nextStatus) => {
    const taskObj = state.tasks.find(t => t.id === taskId);
    const oldStatus = taskObj ? (taskObj.status || 'backlog') : 'backlog';
    if (oldStatus === nextStatus) return;

    dispatch({ type: 'UPDATE_TASK_STATUS', payload: { id: taskId, newStatus: nextStatus } });

    const { error } = await supabase
      .from('tasks')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', taskId);

    if (error) {
      console.error('Failed to update task status:', error.message);
      dispatch({ type: 'UPDATE_TASK_STATUS', payload: { id: taskId, newStatus: oldStatus } });
      showToast(`Couldn't update status: ${error.message}`, 'error');
    } else {
      await logTaskAction(taskId, 'STATUS_CHANGE', `Moved from ${oldStatus.replace('_', ' ')} to ${nextStatus.replace('_', ' ')}`);
    }
  };

  // Task Creation
  const createTask = async (taskPayload) => {
    if (!orgId) {
      showToast('No workspace organization selected.', 'error');
      return { success: false, error: 'No active organization found' };
    }

    const payload = {
      title: taskPayload.title,
      description: taskPayload.description || '',
      status: taskPayload.status || 'backlog',
      priority: taskPayload.priority || 'medium',
      assigned_to: taskPayload.assignedTo || taskPayload.assigned_to || null,
      due_date: taskPayload.dueDate || taskPayload.due_date || null,
      subtasks: taskPayload.subtasks || [],
      org_id: orgId,
      created_by: user?.id
    };

    const { data, error } = await supabase
      .from('tasks')
      .insert([payload])
      .select()
      .single();

    if (error) {
      console.error('Task insert failed:', error.message);
      showToast(`Couldn't create task: ${error.message}`, 'error');
      return { success: false, error };
    }

    dispatch({ type: 'CREATE_TASK', payload: data });
    await logTaskAction(data.id, 'TASK_CREATED', `Created "${data.title}"`);
    showToast('Task created', 'success');
    return { success: true, data };
  };

  // Non-blocking Soft Task Deletion
  const deleteTask = async (taskId) => {
    const targetTask = state.tasks.find(t => t.id === taskId);
    dispatch({ type: 'DELETE_TASK', payload: { id: taskId } });

    try {
      const updatePromise = supabase
        .from('tasks')
        .update({ is_deleted: true, updated_at: new Date().toISOString() })
        .eq('id', taskId);

      const logPromise = logTaskAction(
        taskId,
        'TASK_DELETED',
        targetTask?.title ? `Moved "${targetTask.title}" to trash` : 'Moved task to trash'
      );

      const [{ error }] = await Promise.all([updatePromise, logPromise]);

      if (error) throw error;
      showToast('Moved to trash', 'info');
      return { success: true };
    } catch (err) {
      console.error('Soft delete failed:', err);
      if (orgId) fetchTasks(orgId);
      showToast(`Couldn't delete task: ${err.message || 'Permission or network error'}`, 'error');
      return { success: false, error: err };
    }
  };

  // Admin Role Management
  const updateMemberRole = useCallback(async (memberId, nextRole) => {
    if (!canManageOrganization(profileRole)) {
      showToast('Only admins can change member roles.', 'error');
      return { success: false };
    }
    if (memberId === profileId) {
      showToast('You cannot change your own role.', 'error');
      return { success: false };
    }
    if (![ROLES.ADMIN, ROLES.MANAGER, ROLES.EMPLOYEE].includes(nextRole)) {
      return { success: false };
    }

    const { data, error } = await supabase
      .from('profiles')
      .update({ role: nextRole, updated_at: new Date().toISOString() })
      .eq('id', memberId)
      .eq('org_id', orgId)
      .select()
      .maybeSingle();

    if (error || !data) {
      showToast(error?.message ? `Role update failed: ${error.message}` : 'Role update blocked by database permissions.', 'error');
      return { success: false, error };
    }

    dispatch({ type: 'UPDATE_ORG_MEMBER_ROLE', payload: { id: memberId, role: data.role } });
    showToast(`Updated role to ${data.role}`, 'success');
    return { success: true, data };
  }, [profileRole, profileId, orgId, showToast]);

  return (
    <TaskContext.Provider
      value={{
        state,
        dispatch,
        user,
        profile,
        loading,
        isWorkspaceHydrating,
        createTask,
        updateTaskStatus,
        deleteTask,
        logTaskAction,
        updateMemberRole,
        fetchTasks: () => fetchTasks(orgId),
        refreshProfile,
        setSigningUp,
        showToast
      }}
    >
      {children}

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
          role="status"
          aria-live="polite"
        >
          {toasts.map(t => {
            const Icon = t.type === 'success' ? CheckCircle2 : t.type === 'error' ? AlertCircle : Info;
            const tone =
              t.type === 'success'
                ? 'border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300'
                : t.type === 'error'
                  ? 'border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300'
                  : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200';

            return (
              <div
                key={t.id}
                className={`pointer-events-auto flex items-center justify-between gap-3 rounded-lg border bg-white dark:bg-zinc-900 px-3.5 py-2.5 shadow-lg text-xs font-medium ${tone}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate text-zinc-800 dark:text-zinc-100">{t.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className="p-0.5 rounded text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </TaskContext.Provider>
  );
}

export function useTasks() {
  const context = useContext(TaskContext);
  if (!context) throw new Error('useTasks must be used within a TaskProvider.');
  return context;
}
