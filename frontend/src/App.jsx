import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import Home from './pages/Home.jsx'
import Database from './pages/Database.jsx'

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
          </div>
        </nav>
        <div className="page-content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/database" element={<Database />} />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  )
}
