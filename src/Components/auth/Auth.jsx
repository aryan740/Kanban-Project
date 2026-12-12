import React, { useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { useTasks } from '../../Context/TaskContext';
import { Layers, Lock, Mail, Building2, User } from 'lucide-react';

export default function Auth() {
  const { refreshProfile, setSigningUp, showToast } = useTasks();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState('admin');
  const [targetOrgId, setTargetOrgId] = useState('');
  const [orgName, setOrgName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleAuth = async (e) => {
    e.preventDefault();
    if (!email || !password || (isSignUp && !username.trim())) return;

    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      if (isSignUp) {
        if (role === 'admin' && !orgName.trim()) {
          throw new Error('Please enter a workspace name.');
        }
        if (role === 'employee' && !targetOrgId.trim()) {
          throw new Error('Please enter the Organization ID from your workspace admin.');
        }

        setSigningUp(true);

        const { data: authData, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: username.trim() } }
        });

        if (signUpError) throw signUpError;
        if (!authData?.user) throw new Error('Could not create account. Please try again.');

        let resolvedOrgId = targetOrgId.trim();

        if (role === 'admin') {
          const generatedOrgId = `org_${Math.random().toString(36).substring(2, 10)}`;
          const { error: orgError } = await supabase
            .from('organizations')
            .insert([{
              id: generatedOrgId,
              name: orgName.trim(),
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            }]);

          if (orgError) throw orgError;
          resolvedOrgId = generatedOrgId;
        }

        const { error: profileError } = await supabase
          .from('profiles')
          .upsert([{
            id: authData.user.id,
            username: username.trim(),
            role: role === 'admin' ? 'admin' : 'employee',
            org_id: resolvedOrgId,
            updated_at: new Date().toISOString()
          }]);

        if (profileError) {
          throw new Error(`Profile setup failed: ${profileError.message}`);
        }

        if (!authData.session) {
          setSuccessMsg('Account created. Check your email to confirm before signing in.');
          return;
        }

        await refreshProfile(authData.user.id);
        if (role === 'admin') {
          showToast(`Workspace "${orgName.trim()}" created`, 'success');
        } else {
          showToast('Joined workspace', 'success');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password
        });
        if (error) throw error;
      }
    } catch (err) {
      setErrorMsg(err.message || 'Sign in failed. Check your email and password.');
    } finally {
      setSigningUp(false);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 py-10 transition-colors">
      <div className="w-full max-w-[400px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-7 shadow-sm">
        {/* Brand */}
        <div className="flex items-center gap-2.5 mb-6">
          <div className="bg-indigo-600 text-white p-2 rounded-lg">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-slate-900 dark:text-white leading-tight">
              Synapse
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isSignUp ? 'Set up your team workspace' : 'Sign in to your workspace'}
            </p>
          </div>
        </div>

        {/* Mode Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 mb-5">
          <button
            type="button"
            onClick={() => {
              setIsSignUp(false);
              setErrorMsg('');
              setSuccessMsg('');
            }}
            className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              !isSignUp
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setIsSignUp(true);
              setErrorMsg('');
              setSuccessMsg('');
            }}
            className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              isSignUp
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Create account
          </button>
        </div>

        {errorMsg && (
          <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-3 py-2.5 rounded-lg text-xs font-medium mb-4">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 px-3 py-2.5 rounded-lg text-xs font-medium mb-4">
            {successMsg}
          </div>
        )}

        <form onSubmit={handleAuth} className="space-y-3.5">
          {isSignUp && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Display name
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. Aryan"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none text-slate-900 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Workspace setup
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('admin')}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      role === 'admin'
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/50 dark:border-indigo-800 dark:text-indigo-300'
                        : 'bg-white dark:bg-slate-950 text-slate-600 border-slate-200 dark:border-slate-700 dark:text-slate-400'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" /> New workspace
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('employee')}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      role === 'employee'
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/50 dark:border-indigo-800 dark:text-indigo-300'
                        : 'bg-white dark:bg-slate-950 text-slate-600 border-slate-200 dark:border-slate-700 dark:text-slate-400'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" /> Join team
                  </button>
                </div>
              </div>

              {role === 'admin' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Workspace name
                  </label>
                  <input
                    type="text"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="e.g. Acme Engineering"
                    className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none text-slate-900 dark:text-white"
                    required
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Organization ID
                  </label>
                  <input
                    type="text"
                    value={targetOrgId}
                    onChange={(e) => setTargetOrgId(e.target.value)}
                    placeholder="Paste ID from your admin"
                    className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none text-slate-900 dark:text-white"
                    required
                  />
                </div>
              )}
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none text-slate-900 dark:text-white"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none text-slate-900 dark:text-white"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 mt-2 cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : isSignUp ? (
              'Create account'
            ) : (
              'Sign in'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
