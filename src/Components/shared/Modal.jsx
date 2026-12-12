import React, { useState, useEffect } from 'react';
import { canAssignTasks, canUpdateTask, useTasks } from '../../Context/TaskContext';
import { supabase } from '../../lib/supabaseClient';
import { X, Plus, Trash2, Calendar, UserCheck, MessageSquare, Send } from 'lucide-react';

function formatCommentTime(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export default function Modal({ mode, taskToEdit, initialStatus = 'backlog', onClose }) {
  const { state, dispatch, profile, createTask, logTaskAction, showToast } = useTasks();
  const canAssign = canAssignTasks(profile?.role);
  const canEditTask = mode === 'create' ? canAssign : canUpdateTask(taskToEdit, profile);
  const isEmployee = profile?.role === 'employee';
  const isWorkerReadOnly = isEmployee && mode === 'edit';

  const initialAssigned = taskToEdit ? (taskToEdit.assigned_to || taskToEdit.assignedTo || '') : '';
  const initialDueDate = taskToEdit ? (taskToEdit.due_date || taskToEdit.dueDate || '') : '';

  const [title, setTitle] = useState(mode === 'edit' && taskToEdit ? taskToEdit.title : '');
  const [description, setDescription] = useState(mode === 'edit' && taskToEdit ? (taskToEdit.description || '') : '');
  const [status, setStatus] = useState(mode === 'edit' && taskToEdit ? taskToEdit.status : initialStatus);
  const [priority, setPriority] = useState(mode === 'edit' && taskToEdit ? taskToEdit.priority : 'medium');
  const [assignedTo, setAssignedTo] = useState(initialAssigned);
  const [dueDate, setDueDate] = useState(initialDueDate);

  const [subtasks, setSubtasks] = useState(
    mode === 'edit' && taskToEdit ? (taskToEdit.subtasks || taskToEdit.subTasks || []) : []
  );
  const [newSubTaskText, setNewSubTaskText] = useState('');
  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  const taskIdForComments = mode === 'edit' ? taskToEdit?.id : null;

  useEffect(() => {
    if (!taskIdForComments) return;
    let isMounted = true;

    const loadComments = async () => {
      setLoadingComments(true);
      try {
        const { data, error } = await supabase
          .from('task_logs')
          .select('*')
          .eq('task_id', taskIdForComments)
          .eq('action', 'COMMENT')
          .order('created_at', { ascending: true });

        if (!isMounted) return;
        if (!error && data) {
          setComments(data);
        }
      } finally {
        if (isMounted) setLoadingComments(false);
      }
    };

    loadComments();
    return () => {
      isMounted = false;
    };
  }, [taskIdForComments]);

  const handleAddSubTask = () => {
    if (!newSubTaskText.trim() || isWorkerReadOnly) return;
    const newSub = {
      id: `sub-${Date.now()}`,
      text: newSubTaskText.trim(),
      completed: false
    };
    setSubtasks([...subtasks, newSub]);
    setNewSubTaskText('');
  };

  const handleToggleSubTask = async (id) => {
    const targetSub = subtasks.find(s => s.id === id);
    const updatedSubtasks = subtasks.map(sub =>
      sub.id === id ? { ...sub, completed: !sub.completed } : sub
    );
    const previousSubtasks = subtasks;
    setSubtasks(updatedSubtasks);

    if (mode === 'edit' && taskToEdit) {
      const isNowCompleted = targetSub ? !targetSub.completed : false;
      const logDetails = `Toggled subtask "${targetSub?.text || 'Subtask'}" (${isNowCompleted ? 'done' : 'open'})`;

      dispatch({
        type: 'EDIT_TASK',
        payload: { ...taskToEdit, subtasks: updatedSubtasks }
      });

      const { error } = await supabase
        .from('tasks')
        .update({
          subtasks: updatedSubtasks,
          updated_at: new Date().toISOString()
        })
        .eq('id', taskToEdit.id);

      if (error) {
        setSubtasks(previousSubtasks);
        dispatch({
          type: 'EDIT_TASK',
          payload: { ...taskToEdit, subtasks: previousSubtasks }
        });
        showToast(`Couldn't update checklist: ${error.message}`, 'error');
        return;
      }

      if (logTaskAction) {
        await logTaskAction(taskToEdit.id, 'CHECKLIST_UPDATE', logDetails);
      }
    }
  };

  const handleDeleteSubTask = (id) => {
    if (isWorkerReadOnly) return;
    setSubtasks(subtasks.filter(sub => sub.id !== id));
  };

  const handlePostComment = async () => {
    const text = newComment.trim();
    if (!text || !taskIdForComments || postingComment) return;
    setPostingComment(true);
    try {
      const inserted = await logTaskAction(taskIdForComments, 'COMMENT', text);
      if (inserted) {
        setComments(prev => [...prev, inserted]);
        setNewComment('');
      } else {
        showToast('Could not post comment', 'error');
      }
    } finally {
      setPostingComment(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canEditTask || isSubmitting) return;
    if (!title.trim()) {
      showToast('Please enter a task title.', 'error');
      return;
    }

    setIsSubmitting(true);

    try {
      if (mode === 'create') {
        if (!canAssign) {
          showToast('Only admins and managers can create tasks.', 'error');
          return;
        }

        const res = await createTask({
          title: title.trim(),
          description: description.trim(),
          status,
          priority,
          assignedTo: assignedTo || null,
          dueDate: dueDate || null,
          subtasks
        });
        if (!res.success) return;
      } else if (mode === 'edit' && taskToEdit) {
        const updatePayload = {
          subtasks,
          status,
          updated_at: new Date().toISOString()
        };

        if (!isWorkerReadOnly) {
          updatePayload.title = title.trim();
          updatePayload.description = description.trim();
          updatePayload.priority = priority;
          updatePayload.assigned_to = assignedTo || null;
          updatePayload.due_date = dueDate || null;
        }

        const { error } = await supabase
          .from('tasks')
          .update(updatePayload)
          .eq('id', taskToEdit.id);

        if (error) {
          showToast(`Couldn't save task: ${error.message}`, 'error');
          return;
        }

        dispatch({
          type: 'EDIT_TASK',
          payload: {
            ...taskToEdit,
            ...updatePayload,
            assignedTo: updatePayload.assigned_to ?? taskToEdit.assignedTo,
            dueDate: updatePayload.due_date ?? taskToEdit.dueDate
          }
        });

        if (logTaskAction) {
          const actionDetail = isWorkerReadOnly
            ? `Updated progress on "${taskToEdit.title}"`
            : `Updated "${title.trim()}"`;
          await logTaskAction(taskToEdit.id, 'TASK_EDITED', actionDetail);
        }

        showToast(isWorkerReadOnly ? 'Progress saved' : 'Task updated', 'success');
      }

      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4"
      onClick={() => { if (!isSubmitting) onClose(); }}
    >
      <div
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 sticky top-0 bg-white dark:bg-zinc-900 z-10">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {mode === 'create' ? 'New Task' : (isWorkerReadOnly ? 'Task Details & Checklist' : 'Edit Task')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 flex-1">
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Fix session expiration handling"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-md text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 disabled:bg-zinc-50 dark:disabled:bg-zinc-900/50 disabled:text-zinc-500"
              required
              disabled={isWorkerReadOnly || isSubmitting}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Description
            </label>
            <textarea
              rows="2"
              placeholder="Add context, links, or acceptance criteria..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-md text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none text-zinc-900 dark:text-zinc-100 resize-none placeholder:text-zinc-400 disabled:bg-zinc-50 dark:disabled:bg-zinc-900/50 disabled:text-zinc-500"
              disabled={isWorkerReadOnly || isSubmitting}
            />
          </div>

          {/* Status & Priority */}
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                disabled={isSubmitting}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-md text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:border-blue-600 focus:outline-none cursor-pointer"
              >
                <option value="backlog">Backlog</option>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="review">Review</option>
                <option value="done">Done</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-md text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:border-blue-600 focus:outline-none cursor-pointer disabled:bg-zinc-50 dark:disabled:bg-zinc-900/50 disabled:cursor-default"
                disabled={isWorkerReadOnly || isSubmitting}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          {/* Assignee & Due Date */}
          <div className="grid grid-cols-2 gap-3.5 pt-1">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                <UserCheck className="w-3.5 h-3.5 text-zinc-400" />
                Assignee
              </label>
              {canAssign ? (
                <select
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  disabled={isWorkerReadOnly || isSubmitting}
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-md text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:border-blue-600 focus:outline-none cursor-pointer"
                >
                  <option value="">Unassigned</option>
                  {state.orgMembers?.map(member => (
                    <option key={member.id} value={member.username}>
                      {member.username} ({member.role})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={assignedTo || 'Unassigned'}
                  disabled
                  className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-700 rounded-md text-xs font-medium text-zinc-500 dark:text-zinc-400"
                />
              )}
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                Due date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                disabled={isWorkerReadOnly || !canAssign || isSubmitting}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-md text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:border-blue-600 focus:outline-none disabled:bg-zinc-50 dark:disabled:bg-zinc-900/50 disabled:text-zinc-500"
              />
            </div>
          </div>

          {/* Checklist */}
          <div className="border-t border-zinc-100 dark:border-zinc-800 pt-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Checklist
              </label>
              {subtasks.length > 0 && (
                <span className="text-xs text-zinc-400 tabular-nums">
                  {subtasks.filter(s => s.completed).length}/{subtasks.length} completed
                </span>
              )}
            </div>

            {!isWorkerReadOnly && (
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Add a subtask..."
                  value={newSubTaskText}
                  onChange={(e) => setNewSubTaskText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubTask();
                    }
                  }}
                  disabled={isSubmitting}
                  className="flex-1 px-3 py-1.5 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-md text-xs focus:border-blue-600 focus:outline-none text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
                />
                <button
                  type="button"
                  onClick={handleAddSubTask}
                  disabled={isSubmitting || !newSubTaskText.trim()}
                  className="bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-3 py-1.5 rounded-md hover:bg-zinc-800 dark:hover:bg-white flex items-center justify-center cursor-pointer disabled:opacity-40"
                  aria-label="Add subtask"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="max-h-36 overflow-y-auto space-y-1.5">
              {subtasks.length > 0 ? (
                subtasks.map(sub => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/70 dark:border-zinc-800 rounded-md px-3 py-2 group/item"
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={Boolean(sub.completed)}
                        onChange={() => handleToggleSubTask(sub.id)}
                        disabled={isSubmitting}
                        className="rounded border-zinc-300 text-blue-600 focus:ring-blue-600 w-4 h-4 cursor-pointer shrink-0"
                      />
                      <span
                        className={`text-xs font-medium truncate ${
                          sub.completed
                            ? 'line-through text-zinc-400 dark:text-zinc-500'
                            : 'text-zinc-700 dark:text-zinc-200'
                        }`}
                      >
                        {sub.text}
                      </span>
                    </label>
                    {!isWorkerReadOnly && (
                      <button
                        type="button"
                        onClick={() => handleDeleteSubTask(sub.id)}
                        className="text-zinc-400 hover:text-rose-600 opacity-0 group-hover/item:opacity-100 p-0.5 rounded cursor-pointer ml-2"
                        aria-label="Remove subtask"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-xs text-zinc-400 dark:text-zinc-500 py-1">
                  No checklist items yet.
                </p>
              )}
            </div>
          </div>

          {/* Comments (Edit Mode) */}
          {mode === 'edit' && taskToEdit && (
            <div className="border-t border-zinc-100 dark:border-zinc-800 pt-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  <MessageSquare className="w-3.5 h-3.5 text-zinc-400" />
                  Comments
                </label>
                {comments.length > 0 && (
                  <span className="text-xs text-zinc-400 tabular-nums">{comments.length}</span>
                )}
              </div>

              <div className="max-h-36 overflow-y-auto space-y-2">
                {loadingComments ? (
                  <p className="text-xs text-zinc-400 py-1">Loading comments...</p>
                ) : comments.length > 0 ? (
                  comments.map((comment) => (
                    <div
                      key={comment.id}
                      className="rounded-md bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/70 dark:border-zinc-800 px-3 py-2 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {comment.operator || 'Member'}
                        </span>
                        <span className="text-zinc-400 dark:text-zinc-500">
                          {formatCommentTime(comment.created_at)}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
                        {comment.details}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-zinc-400 dark:text-zinc-500 py-1">
                    No comments yet.
                  </p>
                )}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Write a comment..."
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handlePostComment();
                    }
                  }}
                  disabled={postingComment}
                  className="flex-1 px-3 py-1.5 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-md text-xs focus:border-blue-600 focus:outline-none text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
                />
                <button
                  type="button"
                  onClick={handlePostComment}
                  disabled={postingComment || !newComment.trim()}
                  className="px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Send className="w-3 h-3" />
                  <span>Post</span>
                </button>
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="border-t border-zinc-100 dark:border-zinc-800 pt-4 flex items-center justify-end gap-2 sticky bottom-0 bg-white dark:bg-zinc-900">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-3.5 py-2 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-blue-600 text-white rounded-md text-xs font-medium hover:bg-blue-700 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : (mode === 'create' ? 'Create Task' : (isWorkerReadOnly ? 'Save Progress' : 'Save Changes'))}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
