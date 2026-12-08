import { createRoot } from 'react-dom/client';
import './styles.css';
import { RouterProvider } from './lib/router';
import { AuthProvider } from './lib/auth';
import { ToastProvider } from './lib/ui';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <RouterProvider><ToastProvider><AuthProvider><App /></AuthProvider></ToastProvider></RouterProvider>,
);
