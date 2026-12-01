import { renderToString } from 'react-dom/server';
import App from './App.tsx';

/**
 * Server entry used ONLY to prerender the homepage at build time.
 * The client still hydrates as a normal SPA via createRoot (main.tsx),
 * so the static HTML is what search engines read without running JS.
 */
export function render(): string {
  return renderToString(<App />);
}
