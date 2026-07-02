import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import Home from './pages/Home.jsx'
import Database from './pages/Database.jsx'
import History from './pages/History.jsx'

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <nav className="topnav">
          <span className="topnav-brand">Data Contract Guardian</span>
          <div className="topnav-links">
            <NavLink to="/" end className={({ isActive }) => isActive ? 'active' : ''}>
              Overview
            </NavLink>
            <NavLink to="/database" className={({ isActive }) => isActive ? 'active' : ''}>
              Database
            </NavLink>
            <NavLink to="/history" className={({ isActive }) => isActive ? 'active' : ''}>
              History
            </NavLink>
          </div>
        </nav>
        <div className="page-content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/database" element={<Database />} />
            <Route path="/history" element={<History />} />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  )
}
