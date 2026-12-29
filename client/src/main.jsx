import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './lib/auth';
import { UIProvider } from './components/ui';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <BrowserRouter><UIProvider><AuthProvider><App /></AuthProvider></UIProvider></BrowserRouter>
);
