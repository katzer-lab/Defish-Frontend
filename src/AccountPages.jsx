import { useState } from 'react';
import App from './App';
import useRemote from './useRemote';
import { apiUrl, requestJSON } from './api';
import { classLabel } from './classLabels';

export function AuthPage({ register = false }) {
  const [values, setValues] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const update = (e) => { setValues((v) => ({ ...v, [e.target.name]: e.target.value })); setErrors((v) => ({ ...v, [e.target.name]: '' })); setError(''); };
  const submit = async (e) => {
    e.preventDefault();
    const issues = {};
    if (register && (values.name.trim().length < 2 || values.name.trim().length > 80)) issues.name = 'Enter a name between 2 and 80 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) issues.email = 'Enter a valid email address.';
    if (!values.password || values.password.length > 128 || (register && values.password.length < 8)) issues.password = register ? 'Use a password between 8 and 128 characters.' : 'Enter your password.';
    if (register && values.confirm !== values.password) issues.confirm = 'The passwords do not match.';
    setErrors(issues); setError('');
    const first = Object.keys(issues)[0];
    if (first) { e.currentTarget.elements[first].focus(); return; }
    setBusy(true);
    try {
      await requestJSON(`/auth/${register ? 'register' : 'login'}`, { method: 'POST', json: { email: values.email, password: values.password, ...(register ? { name: values.name } : {}) } });
      window.location.assign('/history/');
    } catch (failure) {
      const detail = failure.response?.data?.detail;
      if (Array.isArray(detail)) setErrors(Object.fromEntries(detail.map((item) => [item.loc.at(-1), item.msg.replace(/^Value error, /, '')])));
      else setError(typeof detail === 'string' ? detail : 'Could not reach the server. Please try again.');
    } finally { setBusy(false); }
  };
  const input = (name, label, type, autoComplete) => <label><span id={`auth-${name}-label`}>{label}</span><input name={name} type={type} autoComplete={autoComplete} value={values[name]} onChange={update} required
    aria-labelledby={`auth-${name}-label`} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `auth-${name}-error` : undefined} />{errors[name] && <span className="field-error" id={`auth-${name}-error`} role="alert">{errors[name]}</span>}</label>;
  return <><header className="page-intro"><p className="eyebrow">Your Defish account</p><h1>{register ? 'Create an account' : 'Welcome back'}</h1><p className="lead">Save your own analyses and return to their photographs and per-fish results.</p></header>
    <form className="feedback-form auth-form" onSubmit={submit} noValidate aria-label={register ? 'Create account' : 'Sign in'}>
      {register && input('name', 'Your name', 'text', 'name')}
      {input('email', 'Email', 'email', 'email')}
      {input('password', 'Password', 'password', register ? 'new-password' : 'current-password')}
      {register && <p className="small muted">Use 8–128 characters. Your password is never shown in your profile.</p>}
      {register && input('confirm', 'Confirm password', 'password', 'new-password')}
      {error && <p className="field-error" role="alert">{error}</p>}
      <button className="button primary" type="submit" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
      <p className="small muted">{register ? 'Already have an account? ' : 'New to Defish? '}<a href={register ? '/login/' : '/register/'}>{register ? 'Sign in' : 'Create an account'}</a></p>
    </form></>;
}

export function HistoryPage({ user, userLoading, analysisId }) {
  const { data, loading, error, reload } = useRemote(user ? (analysisId ? `/history/${analysisId}` : '/history') : null);
  if (userLoading) return <p className="status-note" role="status">Loading your account…</p>;
  if (!user) return <section className="model-note"><h1>Your analyses are private</h1><p>Sign in to view your history. Guest analyses are temporary.</p><a className="button primary" href="/login/">Sign in</a></section>;
  const result = analysisId && data ? { ...data, photoUrl: data.photoUrl ? `${apiUrl()}${data.photoUrl}` : null } : null;
  return <><header className="page-intro"><p className="eyebrow">{user.name} · {user.email}</p><h1>{analysisId ? 'Your saved analysis' : 'Your analysis history'}</h1><p className="lead">Completed analyses are saved automatically while you are signed in. Your photographs and results are visible only to you.</p></header>
    {analysisId && <p><a className="text-link" href="/history/">← Back to history</a></p>}
    {loading && <p className="status-note" role="status">Loading your analyses…</p>}
    {error && <div className="model-note" role="alert"><p>{error}</p><button className="button secondary" onClick={reload}>Try again</button></div>}
    {!loading && !error && result && <section className="analysis-workspace"><h2>{data.filename}</h2><p className="small muted">{new Date(data.created_at).toLocaleString('en-GB')}</p><App key={data.id} embedded savedResult={result} /></section>}
    {!analysisId && data && !error && <>{data.length === 0 ? <div className="empty-results"><h2>No saved analyses yet</h2><p>Analyze a photo while signed in to start your history.</p><a className="button primary" href="/diagnose/">Analyze a photo</a></div> : <div className="case-grid history-grid">{data.map((item) => <article className="case-card" key={item.id}>
      <a href={`/history/${item.id}/`}><img loading="lazy" src={`${apiUrl()}/history/${item.id}/photo`} alt={`Your aquarium photograph: ${item.filename}`} /></a>
      <div className="case-card-body"><p className="eyebrow">{new Date(item.created_at).toLocaleString('en-GB')}</p><h2>{item.filename}</h2>
        <p>{item.detections.length ? [...new Set(item.detections.map((d) => classLabel(d.classification_class)))].join(', ') : 'No fish detected'}</p><a className="text-link" href={`/history/${item.id}/`}>Open saved analysis ↗</a></div></article>)}</div>}</>}
  </>;
}
