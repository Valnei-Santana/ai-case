import { NavLink, Outlet } from 'react-router-dom';
import { ApiStatus } from './ApiStatus';

const NAV_ITEMS = [
  { to: '/', label: '01 Plantas', end: true },
  { to: '/analise', label: '02 Análise', end: false },
  { to: '/historico', label: '03 Histórico', end: false },
];

/** Estrutura comum a todas as telas: cabeçalho com marca, navegação e status da API. */
export function Layout() {
  return (
    <div className="app">
      <header className="app-header">
        <div className="container app-header__inner">
          <NavLink to="/" className="brand">
            <svg
              aria-hidden="true"
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 21V11" />
              <path d="M12 11C12 7 9 4 4 4c0 4 3 7 8 7z" />
              <path d="M12 13c0-3 2.5-6 8-6 0 4-3 6-8 6z" />
            </svg>
            <span className="brand__name">SmartGarden</span>
            <span className="brand__tag">AI</span>
          </NavLink>

          <nav aria-label="Principal" className="nav">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className="nav__link">
                {item.label}
              </NavLink>
            ))}
          </nav>

          <ApiStatus />
        </div>
      </header>

      <main className="container app-main">
        <Outlet />
      </main>
    </div>
  );
}
