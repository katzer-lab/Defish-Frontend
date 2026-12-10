import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import './index.css';
import Site from './Site.jsx';

const container = document.getElementById('root');
const path = window.location.pathname.replace(/\/?$/, '/');
const page = <StrictMode><Site path={path} /></StrictMode>;
if (container.hasChildNodes()) hydrateRoot(container, page);
else createRoot(container).render(page);
