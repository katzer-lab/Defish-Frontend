import { useState } from 'react';
import App from './App.jsx';
import { DEFAULT_FILTERS, confidenceError, selectExamples, validateFeedback } from './interactions.js';
import Lightfall from './Lightfall.jsx';
import { classLabel } from './classLabels.js';
import useRemote from './useRemote';
import { requestJSON } from './api';
import { AuthPage, HistoryPage } from './AccountPages';

const COLORS = ['#A6C8FF', '#5227FF', '#FF9FFC'];
const HOME_IDS = ['example-01', 'example-02', 'example-04', 'example-07', 'example-08', 'example-09'];
const percent = (n) => `${(n * 100).toFixed(1)}%`;
const pathFor = (example) => `/examples/${example.id}/`;

function BoxPhoto({ example, eager = false }) {
  return <div className="case-photo">
    <img src={example.thumbnailUrl || example.photoUrl} width={example.image_width} height={example.image_height}
      alt={example.photoAlt} loading={eager ? 'eager' : 'lazy'} />
    <svg viewBox={`0 0 ${example.image_width} ${example.image_height}`} aria-hidden="true">
      {example.detections.map((d, i) => <rect key={i} x={d.x_min} y={d.y_min}
        width={d.x_max - d.x_min} height={d.y_max - d.y_min} fill="none"
        stroke={d.classification_class === 'healthy' ? 'lime' : 'red'}
        strokeWidth="2" vectorEffect="non-scaling-stroke" />)}
    </svg>
  </div>;
}

function Predictions({ example }) {
  return <ul className="prediction-list">{example.detections.map((d, i) =>
    <li key={i}><span>{classLabel(d.classification_class)}</span><span>{percent(d.classification_confidence)}{d.uncertain && <span className="uncertain-label">Uncertain</span>}</span></li>
  )}</ul>;
}

function ExampleCard({ example }) {
  return <article className="case-card">
    <a className="case-image-link" href={pathFor(example)} aria-label={`Open ${example.title}`}><BoxPhoto example={example} /></a>
    <div className="case-card-body">
      <p className="eyebrow">Model prediction</p>
      <h3><a href={pathFor(example)}>{example.title}</a></h3>
      <Predictions example={example} />
      <a className="text-link" href={pathFor(example)}>View diagnosis <span aria-hidden="true">↗</span></a>
    </div>
  </article>;
}

function ExampleGrid({ items }) {
  return <div className="case-grid">{items.map((example) => <ExampleCard key={example.id} example={example} />)}</div>;
}

function PageIntro({ label, title, children }) {
  return <header className="page-intro"><p className="eyebrow">{label}</p><h1>{title}</h1><p className="lead">{children}</p></header>;
}

function Home({ examples }) {
  const example = examples[0];
  return <>
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy"><p className="eyebrow">A closer look at aquarium health</p>
        <h1 id="hero-title">Find fish.<br /><span>Check for disease.</span></h1>
        <p className="lead">One photo, a result for each fish. Defish locates fish in your aquarium and suggests a possible condition, with confidence and alternative predictions.</p>
        <div className="button-row"><a className="button primary" href="/diagnose/">Analyze a photo <span aria-hidden="true">↗</span></a><a className="button secondary" href="/examples/">Explore examples</a></div>
        <p className="small muted">JPEG, PNG and HEIC · per-fish results</p>
      </div>
      <article className="hero-result"><a href={pathFor(example)} aria-label="Open the orange betta diagnosis"><BoxPhoto example={example} eager /></a>
        <div className="hero-result-caption"><div><p className="eyebrow">Model prediction</p><h2>{classLabel(example.detections[0].classification_class)}</h2></div><strong>{percent(example.detections[0].classification_confidence)}</strong></div>
        <p className="hero-note">Orange betta <span>Open the outlined result ↗</span></p>
      </article>
    </section>
    <section className="steps" aria-label="How it works"><article><span className="step-number">01</span><h2>Upload a photo</h2><p>Keep the fish visible and the photo in focus.</p></article><article><span className="step-number">02</span><h2>Select a fish</h2><p>Each detected fish gets its own outline.</p></article><article><span className="step-number">03</span><h2>Inspect the result</h2><p>See the crop, confidence, alternatives and advice.</p></article></section>
    <section className="section" aria-labelledby="home-examples"><div className="section-heading"><div><p className="eyebrow">From photo to prediction</p><h2 id="home-examples">See what a result looks like</h2></div><a className="text-link" href="/examples/">All {examples.length} examples <span aria-hidden="true">↗</span></a></div>
      <ExampleGrid items={HOME_IDS.map((id) => examples.find((e) => e.id === id)).filter(Boolean)} />
    </section>
    <aside className="model-note"><h2>A prediction needs context</h2><p>These are real outputs from the Defish models. A predicted class is a hint, not a confirmed diagnosis. Uncertain results stay marked; a fish health professional can help interpret symptoms.</p></aside>
  </>;
}

function Catalogue({ examples }) {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [confidence, setConfidence] = useState('0');
  const [showError, setShowError] = useState(false);
  const error = confidenceError(confidence);
  const items = selectExamples(examples, filters);
  const diseases = [...new Set(examples.flatMap((e) => e.detections.map((d) => d.classification_class)))].filter((c) => c !== 'healthy').sort();
  const update = (key, value) => setFilters((previous) => ({ ...previous, [key]: value }));
  const reset = () => { setFilters(DEFAULT_FILTERS); setConfidence('0'); setShowError(false); };
  return <><PageIntro label="Diagnostic examples" title="A result for every fish">Explore {examples.length} photographs analyzed by the existing Defish pipeline. Open an example to inspect its boxes and per-fish predictions.</PageIntro>
    <form className="filter-panel" aria-labelledby="filter-title" noValidate onReset={reset} onSubmit={(event) => {
      event.preventDefault(); setShowError(true);
      if (error) event.currentTarget.elements.confidence.focus();
    }}><h2 id="filter-title">Browse examples</h2><p className="small muted" id="filter-help">Results update as you type. A photo is unhealthy when at least one fish has a disease prediction. The disease and confidence must match the same fish.</p>
      <div className="filter-fields">
        <label className="search-field">Search<input type="search" name="search" placeholder="Fish or predicted condition" value={filters.search} onChange={(e) => update('search', e.target.value)} /></label>
        <label>Result<select name="result" value={filters.result} onChange={(e) => setFilters((previous) => ({ ...previous, result: e.target.value, disease: e.target.value === 'healthy' ? 'all' : previous.disease }))}><option value="all">All results</option><option value="healthy">Healthy</option><option value="unhealthy">Unhealthy</option></select></label>
        <label>Disease<select name="disease" value={filters.disease} disabled={filters.result === 'healthy'} onChange={(e) => setFilters((previous) => ({ ...previous, disease: e.target.value, result: e.target.value === 'all' ? previous.result : 'unhealthy' }))}><option value="all">All diseases</option>{diseases.map((d) => <option key={d} value={d}>{classLabel(d)}</option>)}</select></label>
        <label><span id="confidence-label">Minimum confidence (%)</span><input aria-labelledby="confidence-label" type="number" name="confidence" min="0" max="100" step="any" required value={confidence} aria-invalid={showError && !!error} aria-describedby={showError && error ? 'confidence-error' : 'filter-help'} onBlur={() => setShowError(true)} onChange={(e) => {
          const value = e.target.value; setConfidence(value);
          if (!confidenceError(value)) update('minConfidence', Number(value));
        }} />{showError && error && <span className="field-error" id="confidence-error" role="alert">{error} Showing the last valid results.</span>}</label>
        <label>Sort by<select name="sort" value={filters.sort} onChange={(e) => update('sort', e.target.value)}><option value="curated">Curated order</option><option value="confidence-desc">Confidence: high to low</option><option value="confidence-asc">Confidence: low to high</option><option value="title">Title: A–Z</option></select></label>
      </div>
      <div className="filter-actions"><button className="button secondary" type="reset">Reset filters</button><span className="small muted">All predictions remain visible in matching photographs.</span></div>
    </form><div className="section-heading compact"><h2 role="status" aria-live="polite">{items.length} of {examples.length} examples</h2><span className="small muted">Model run: 10 December 2026</span></div>
    {items.length ? <ExampleGrid items={items} /> : <div className="empty-results"><h2>No matching examples</h2><p>Try a different search, disease or confidence threshold.</p><button className="button secondary" type="button" onClick={reset}>Reset filters</button></div>}
    <p className="small muted source-note">Photographs: Wikimedia Commons. Author, licence and source are listed with each example. Classifications are model predictions; disease ground truth is not established.</p>
  </>;
}

function ExampleDetail({ example }) {
  return <><nav className="breadcrumbs" aria-label="Breadcrumb"><a href="/examples/">Examples</a><span aria-hidden="true">/</span><span>{example.title}</span></nav>
    <PageIntro label="Prepared diagnostic example" title={example.title}>A real model output, recorded on 10 December 2026. Select a box or a prediction to inspect the individual fish.</PageIntro>
    <div className="detail-grid"><article className="detail-view"><App embedded savedResult={example} /></article>
      <aside className="detail-meta"><section><h2>About this result</h2><dl><div><dt>Pipeline</dt><dd>Fish detection → condition classification</dd></div><div><dt>Photo size</dt><dd>{example.image_width} × {example.image_height} px</dd></div><div><dt>Fish detected</dt><dd>{example.detections.length}</dd></div><div><dt>Model predictions</dt><dd>{[...new Set(example.detections.map((d) => classLabel(d.classification_class)))].join(', ')}</dd></div></dl><p className="small muted">The confidence describes the classifier output. It does not confirm a disease. Low-confidence predictions keep their original uncertainty flag.</p></section>
      <section className="photo-credit"><h2>Photograph</h2><p>{example.source.title}</p><p>By {example.source.author}</p><p><a href={example.source.page}>Original on Wikimedia Commons</a></p><p><a href={example.source.license_url}>{example.source.license}</a></p><p className="small muted">Resized Commons image, without retouching. Outlines are displayed separately.</p></section></aside></div>
    <div className="callout"><div><h2>Try your own aquarium photo</h2><p>The same per-fish view is available in the analyzer.</p></div><a className="button primary" href="/diagnose/">Open Analyze ↗</a></div>
  </>;
}

function Analyze({ examples, user }) {
  return <><PageIntro label="Photo analysis" title="Take a closer look">Upload an aquarium photo. When the result is ready, select a fish outline to see its predicted condition and confidence.</PageIntro>
    <section className="analysis-workspace" aria-labelledby="upload-title"><div className="section-heading compact"><h2 id="upload-title">Your aquarium photo</h2><span className="pill">JPEG · PNG · HEIC</span></div><App embedded /><p className="small muted">{user ? <>Completed analyses are saved in <a href="/history/">your private history</a>.</> : <>Guest analysis is temporary. <a href="/login/">Sign in</a> to keep a private history.</>} Your upload is not added to the public examples catalogue.</p></section>
    <section className="section" aria-labelledby="prepared-title"><div className="section-heading"><div><p className="eyebrow">Explore before uploading</p><h2 id="prepared-title">Prepared results</h2></div><a className="text-link" href="/examples/">Browse catalogue ↗</a></div><ExampleGrid items={examples.slice(0, 3)} /></section>
    <section className="summary" aria-label="Prepared example dataset"><div><strong>{examples.length}</strong><span>analyzed photos</span></div><div><strong>{examples.reduce((n, e) => n + e.detections.length, 0)}</strong><span>fish detections</span></div><div><strong>{new Set(examples.flatMap((e) => e.detections.map((d) => d.classification_class))).size}</strong><span>predicted classes represented</span></div><p>Summary of the prepared examples above.<br />Local model run: 10 December 2026.</p></section>
  </>;
}

function FeedbackForm() {
  const [values, setValues] = useState({ name: '', email: '', message: '' });
  const [touched, setTouched] = useState({});
  const [preview, setPreview] = useState(null);
  const errors = validateFeedback(values);
  const [sending, setSending] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [sendError, setSendError] = useState('');
  const send = async () => {
    setSending(true); setSendError('');
    try { setReceipt(await requestJSON('/feedback', { method: 'POST', json: preview })); }
    catch (failure) { setSendError(typeof failure.response?.data?.detail === 'string' ? failure.response.data.detail : 'Could not save your message. Check your connection and try again.'); }
    finally { setSending(false); }
  };
  const change = (event) => {
    setValues((previous) => ({ ...previous, [event.target.name]: event.target.value }));
    setPreview(null); setReceipt(null); setSendError('');
  };
  const field = (name) => ({
    name, value: values[name], onChange: change, disabled: sending,
    onBlur: () => setTouched((previous) => ({ ...previous, [name]: true })),
    'aria-labelledby': `feedback-${name}-label`,
    'aria-invalid': !!(touched[name] && errors[name]),
    'aria-describedby': touched[name] && errors[name] ? `${name}-error` : undefined,
  });
  const message = (name) => touched[name] && errors[name] && <span id={`${name}-error`} className="field-error" role="alert">{errors[name]}</span>;
  return <form className="feedback-form" aria-labelledby="feedback-title" noValidate onSubmit={(event) => {
    event.preventDefault(); setTouched({ name: true, email: true, message: true }); setPreview(null);
    const firstError = Object.keys(errors)[0];
    if (firstError) event.currentTarget.elements[firstError].focus();
    else setPreview(Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()])));
  }}><h2 id="feedback-title">Prepare a message</h2><p className="small muted">Preview your message, then send it to Defish.</p>
    <label><span id="feedback-name-label">Your name</span><input {...field('name')} autoComplete="name" placeholder="Name" required minLength="2" maxLength="80" />{message('name')}</label>
    <label><span id="feedback-email-label">Email</span><input {...field('email')} type="email" autoComplete="email" placeholder="you@example.com" required />{message('email')}</label>
    <label><span id="feedback-message-label">Message</span><textarea {...field('message')} rows="5" placeholder="Your question" required minLength="10" maxLength="2000" />{message('message')}</label>
    <div className="feedback-actions"><button className="button primary" type="submit" disabled={sending}>Preview message</button><button className="button secondary" type="button" disabled={sending} onClick={() => { setValues({ name: '', email: '', message: '' }); setTouched({}); setPreview(null); setReceipt(null); setSendError(''); }}>Clear form</button></div>
    {preview && <section className="message-preview" aria-labelledby="preview-title" role="status"><h3 id="preview-title">Message preview</h3><p className="small muted">Review your message before sending it.</p><dl><div><dt>Name</dt><dd>{preview.name}</dd></div><div><dt>Email</dt><dd>{preview.email}</dd></div><div><dt>Message</dt><dd className="preview-text">{preview.message}</dd></div></dl>{sendError && <p className="field-error" role="alert">{sendError}</p>}{receipt ? <p className="status-note" role="status">Message received. Reference #{receipt.id}.</p> : <button className="button primary" type="button" onClick={send} disabled={sending}>{sending ? 'Sending…' : 'Send message'}</button>}</section>}
  </form>;
}

function Contact() {
  return <><PageIntro label="Get in touch" title="Contact Defish">Questions about the project or a result? Preview and send a message using the form below.</PageIntro>
    <div className="contact-grid"><article className="contact-details"><h2>A closer look starts here</h2><p>Defish connects aquarium photographs with per-fish model predictions.</p><dl><div><dt>Address</dt><dd>[Project address]</dd></div><div><dt>Phone</dt><dd>[Contact phone]</dd></div><div><dt>Email</dt><dd>[Contact email]</dd></div><div><dt>Hours</dt><dd>[Contact hours]</dd></div></dl><a className="text-link" href="/diagnose/">Go to Analyze ↗</a></article>
      <FeedbackForm /></div>
  </>;
}

export default function Site({ path = '/', initialExamples = null }) {
  const detailMatch = /^\/examples\/([^/]+)\/$/.exec(path);
  const historyMatch = /^\/history\/(\d+)\/$/.exec(path);
  const needsCatalogue = ['/', '/examples/', '/diagnose/'].includes(path);
  const catalogue = useRemote(needsCatalogue ? '/examples' : null, { initialData: initialExamples });
  const detail = useRemote(detailMatch ? `/examples/${encodeURIComponent(detailMatch[1])}` : null);
  const account = useRemote('/auth/me', { quiet401: true });
  const examples = catalogue.data || [];
  const isSample = path === '/examples/example-01/';
  const isExamples = path.startsWith('/examples/') && !isSample;
  const [logoutError, setLogoutError] = useState('');
  const logout = async () => {
    try { await requestJSON('/auth/logout', { method: 'POST' }); window.location.assign('/login/'); }
    catch { setLogoutError('Could not sign out. Please try again.'); }
  };
  let page;
  const resource = detailMatch ? detail : catalogue;
  if ((needsCatalogue || detailMatch) && resource.loading) page = <p className="status-note" role="status">Loading diagnostic examples…</p>;
  else if ((needsCatalogue || detailMatch) && resource.error) page = <section className="model-note" role="alert"><h1>Could not load examples</h1><p>{resource.error}</p><button className="button secondary" onClick={resource.reload}>Try again</button></section>;
  else if (path === '/') page = examples.length ? <Home examples={examples} /> : <p>No examples have been published yet.</p>;
  else if (path === '/examples/') page = <Catalogue examples={examples} />;
  else if (detailMatch && detail.data) page = <ExampleDetail example={detail.data} />;
  else if (path === '/diagnose/') page = <Analyze examples={examples} user={account.data} />;
  else if (path === '/contacts/') page = <Contact />;
  else if (path === '/login/' || path === '/register/') page = <AuthPage register={path === '/register/'} />;
  else if (path === '/history/' || historyMatch) page = <HistoryPage user={account.data} userLoading={account.loading} analysisId={historyMatch?.[1]} />;
  else page = <><PageIntro label="404" title="Page not found">This page is not part of the project.</PageIntro><a className="button primary" href="/">Back to Home</a></>;
  return <div className="site-shell"><a className="skip-link" href="#main">Skip to content</a>
    <div className="lightfall-bg" aria-hidden="true"><Lightfall colors={COLORS} backgroundColor="#101237" speed={0.3} streakCount={1} streakWidth={0.2} streakLength={1} glow={0.8} density={0.3} twinkle={0.5} zoom={1} backgroundGlow={0.3} opacity={0.5} /></div>
    <header className="site-header container"><a className="brand" href="/" aria-label="Defish home"><img src="/logo.png" alt="Defish fish logo" width="34" height="38" /><span>Defish</span></a>
      <nav aria-label="Main navigation"><a href="/" aria-current={path === '/' ? 'page' : undefined}>Home</a><a href="/examples/" aria-current={isExamples ? 'page' : undefined}>Examples</a><a href="/examples/example-01/" aria-current={isSample ? 'page' : undefined}>Sample</a><a href="/diagnose/" aria-current={path === '/diagnose/' ? 'page' : undefined}>Analyze</a><a href="/contacts/" aria-current={path === '/contacts/' ? 'page' : undefined}>Contact</a>{account.data ? <><a href="/history/" aria-current={path.startsWith('/history/') ? 'page' : undefined}>History</a><button type="button" onClick={logout}>Sign out</button></> : <a href="/login/" aria-current={path === '/login/' ? 'page' : undefined}>Sign in</a>}</nav></header>{logoutError && <p className="container field-error" role="alert">{logoutError}</p>}
    <main id="main" className="container">{page}</main>
    <footer className="site-footer container"><a className="brand" href="/"><img src="/logo.png" alt="Defish fish logo" width="25" height="28" /><span>Defish</span></a><p>A closer look at aquarium health.</p><nav aria-label="Footer navigation"><a href="/examples/">Examples</a><a href="/contacts/">Contact</a></nav><p className="footer-note">Model predictions are hints, not confirmed diagnoses.</p></footer>
  </div>;
}
