import React, { useState, useEffect } from 'react'
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom'
import Login from './pages/Login'
import POS from './pages/POS'
import TableDashboard from './pages/TableDashboard'
import Orders from './pages/Orders'
import MenuManagement from './pages/MenuManagement'
import StaffManagement from './pages/StaffManagement'
import Delivery from './pages/Delivery'
import Reports from './pages/Reports'
import Settings from './pages/Settings'

const navItems = [
  { path: '/', label: 'POS', icon: '💰' },
  { path: '/tables', label: 'Tables', icon: '🪑' },
  { path: '/orders', label: 'Orders', icon: '📋' },
  { path: '/menu', label: 'Menu', icon: '📖' },
  { path: '/staff', label: 'Staff', icon: '👥' },
  { path: '/delivery', label: 'Delivery', icon: '🛵' },
  { path: '/reports', label: 'Reports', icon: '📊' },
  { path: '/settings', label: 'Settings', icon: '⚙️' },
]

export default function App() {
  const [user, setUser] = useState(null)
  const [showMore, setShowMore] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const saved = localStorage.getItem('chaiDhabaUser')
    if (saved) { try { setUser(JSON.parse(saved)) } catch(e) {} }
  }, [])

  const handleLogin = (userData) => {
    setUser(userData)
    localStorage.setItem('chaiDhabaUser', JSON.stringify(userData))
    navigate('/')
  }

  const handleLogout = () => {
    setUser(null)
    localStorage.removeItem('chaiDhabaUser')
    navigate('/')
  }

  if (!user) return <Login onLogin={handleLogin} />

  const primaryNav = navItems.slice(0, 4)
  const secondaryNav = navItems.slice(4)

  return (
    <div className="app-container">
      <aside className="desktop-sidebar">
        <div className="sidebar-header">
          <div className="brand">
            <span className="brand-icon">☕</span>
            <div className="brand-text">
              <strong>Chai Dhaba</strong>
              <small>POS System</small>
            </div>
          </div>
        </div>
        <nav className="sidebar-nav">
          {navItems.map(item => (
            <button
              key={item.path}
              className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
              onClick={() => navigate(item.path)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar">{user.full_name?.charAt(0) || 'U'}</div>
            <div className="user-details">
              <div className="user-name">{user.full_name}</div>
              <div className="user-role">{user.role}</div>
            </div>
          </div>
          <button className="logout-btn" onClick={handleLogout}>🚪</button>
        </div>
      </aside>

      <main className="main-content">
        <Routes>
          <Route path="/" element={<POS user={user} />} />
          <Route path="/tables" element={<TableDashboard user={user} />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/menu" element={<MenuManagement />} />
          <Route path="/staff" element={<StaffManagement />} />
          <Route path="/delivery" element={<Delivery />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/settings" element={<Settings user={user} onLogout={handleLogout} />} />
        </Routes>
      </main>

      <nav className="mobile-bottom-nav">
        {primaryNav.map(item => (
          <button
            key={item.path}
            className={`mobile-nav-item ${location.pathname === item.path ? 'active' : ''}`}
            onClick={() => navigate(item.path)}
          >
            <span className="mobile-nav-icon">{item.icon}</span>
            <span className="mobile-nav-label">{item.label}</span>
          </button>
        ))}
        <button
          className={`mobile-nav-item ${showMore ? 'active' : ''}`}
          onClick={() => setShowMore(!showMore)}
        >
          <span className="mobile-nav-icon">☰</span>
          <span className="mobile-nav-label">More</span>
        </button>
      </nav>

      {showMore && (
        <div className="mobile-more-overlay" onClick={() => setShowMore(false)}>
          <div className="mobile-more-menu" onClick={e => e.stopPropagation()}>
            <div className="more-header">
              <div className="user-info">
                <div className="user-avatar">{user.full_name?.charAt(0) || 'U'}</div>
                <div className="user-details">
                  <div className="user-name">{user.full_name}</div>
                  <div className="user-role">{user.role}</div>
                </div>
              </div>
            </div>
            {secondaryNav.map(item => (
              <button
                key={item.path}
                className={`more-item ${location.pathname === item.path ? 'active' : ''}`}
                onClick={() => { navigate(item.path); setShowMore(false) }}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
            <button className="more-item logout" onClick={handleLogout}>
              <span>🚪</span>
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
