import React, { useState, useEffect, useCallback } from 'react'

function useToast() {
  const [toasts, setToasts] = useState([])
  const addToast = useCallback((message, type = 'success') => {
    const id = Date.now()
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000)
  }, [])
  const ToastDisplay = toasts.length > 0 ? (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.type}`}>{t.type === 'success' ? '✓' : t.type === 'error' ? '✕' : 'ℹ'} {t.message}</div>
      ))}
    </div>
  ) : null
  return { addToast, ToastDisplay }
}

export default function Settings({ user, onLogout }) {
  const [settings, setSettings] = useState({})
  const [activeTab, setActiveTab] = useState('general')
  const [showAddUser, setShowAddUser] = useState(false)
  const [users, setUsers] = useState([])
  const [newUser, setNewUser] = useState({ username: '', password: '', full_name: '', role: 'cashier' })
  const { addToast, ToastDisplay } = useToast()

  useEffect(() => {
    if (window.api) {
      window.api.getSettings().then(setSettings).catch(() => {})
      window.api.getUsers().then(setUsers).catch(() => {})
    }
  }, [])

  const handleSaveSetting = async (key, value) => {
    if (window.api) {
      await window.api.setSetting({ key, value })
      setSettings({ ...settings, [key]: value })
      addToast('Setting saved!', 'success')
    }
  }

  const handleAddUser = async () => {
    if (!newUser.username || !newUser.password || !newUser.full_name) {
      addToast('Fill all fields!', 'error'); return
    }
    if (window.api) {
      const result = await window.api.addUser(newUser)
      if (result.success) {
        addToast('User added!', 'success')
        setShowAddUser(false)
        setNewUser({ username: '', password: '', full_name: '', role: 'cashier' })
        window.api.getUsers().then(setUsers)
      } else {
        addToast(result.error || 'Failed', 'error')
      }
    }
  }

  const handleDeleteUser = async (userId) => {
    if (!confirm('Delete this user?')) return
    if (window.api) {
      await window.api.deleteUser(userId)
      addToast('User deleted!', 'info')
      window.api.getUsers().then(setUsers)
    }
  }

  return (
    <div className="page-container">
      {ToastDisplay}

      <div className="page-header">
        <h2>Settings</h2>
      </div>

      <div className="status-tabs">
        <button className={`category-tab ${activeTab === 'general' ? 'active' : ''}`}
          onClick={() => setActiveTab('general')}>General</button>
        <button className={`category-tab ${activeTab === 'users' ? 'active' : ''}`}
          onClick={() => setActiveTab('users')}>Users</button>
        <button className={`category-tab ${activeTab === 'about' ? 'active' : ''}`}
          onClick={() => setActiveTab('about')}>About</button>
      </div>

      {activeTab === 'general' && (
        <div className="settings-grid">
          <div className="settings-card">
            <h3>Shop Information</h3>
            <div className="checkout-section">
              <label>Shop Name</label>
              <input className="form-input" value={settings.shop_name || ''}
                onChange={e => setSettings({ ...settings, shop_name: e.target.value })}
                onBlur={() => handleSaveSetting('shop_name', settings.shop_name)} />
            </div>
            <div className="checkout-section">
              <label>Shop Name (Urdu)</label>
              <input className="form-input" value={settings.shop_name_urdu || ''}
                onChange={e => setSettings({ ...settings, shop_name_urdu: e.target.value })}
                onBlur={() => handleSaveSetting('shop_name_urdu', settings.shop_name_urdu)} />
            </div>
            <div className="checkout-section">
              <label>Phone</label>
              <input className="form-input" value={settings.shop_phone || ''}
                onChange={e => setSettings({ ...settings, shop_phone: e.target.value })}
                onBlur={() => handleSaveSetting('shop_phone', settings.shop_phone)} />
            </div>
            <div className="checkout-section">
              <label>Address</label>
              <input className="form-input" value={settings.shop_address || ''}
                onChange={e => setSettings({ ...settings, shop_address: e.target.value })}
                onBlur={() => handleSaveSetting('shop_address', settings.shop_address)} />
            </div>
          </div>

          <div className="settings-card">
            <h3>Receipt Settings</h3>
            <div className="checkout-section">
              <label>Tax Rate (%)</label>
              <input className="form-input" type="number" value={settings.tax_rate || '0'}
                onChange={e => setSettings({ ...settings, tax_rate: e.target.value })}
                onBlur={() => handleSaveSetting('tax_rate', settings.tax_rate)} />
            </div>
            <div className="checkout-section">
              <label>Currency</label>
              <input className="form-input" value={settings.currency || 'PKR'}
                onChange={e => setSettings({ ...settings, currency: e.target.value })}
                onBlur={() => handleSaveSetting('currency', settings.currency)} />
            </div>
            <div className="checkout-section">
              <label>Receipt Footer</label>
              <input className="form-input" value={settings.receipt_footer || ''}
                onChange={e => setSettings({ ...settings, receipt_footer: e.target.value })}
                onBlur={() => handleSaveSetting('receipt_footer', settings.receipt_footer)} />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="settings-card">
          <div className="section-header">
            <h3>User Management</h3>
            <button className="btn btn-primary" onClick={() => setShowAddUser(true)}>+ Add User</button>
          </div>
          <table className="table-container">
            <thead>
              <tr>
                <th>Username</th>
                <th>Full Name</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td>{u.username}</td>
                  <td>{u.full_name}</td>
                  <td><span className="badge badge-preparing">{u.role}</span></td>
                  <td><span className={`badge ${u.is_active ? 'badge-ready' : 'badge-cancelled'}`}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td>
                    {u.username !== 'admin' && (
                      <button className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteUser(u.id)}>Delete</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'about' && (
        <div className="settings-card about-section">
          <div className="about-logo">☕</div>
          <h2>Chai Dhaba POS</h2>
          <p>Version 1.0.0</p>
          <p className="about-desc">Complete POS system for Chai Dhabas, Cafes, Tea Stalls & Restaurants</p>
          <div className="about-features">
            <p>✅ Token Receipt Printing</p>
            <p>✅ Table-wise Running Order</p>
            <p>✅ Menu Management</p>
            <p>✅ Dine-in, Takeaway, Delivery</p>
            <p>✅ Staff Management</p>
            <p>✅ Daily Sales Reports</p>
            <p>✅ Live Dashboard</p>
          </div>
          <div className="about-footer">
            <p>Logged in as: <strong>{user.full_name}</strong> ({user.role})</p>
            <button className="btn btn-outline-danger" onClick={onLogout}>Logout</button>
          </div>
        </div>
      )}

      {showAddUser && (
        <div className="modal-overlay" onClick={() => setShowAddUser(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-top">
              <h5>Add User</h5>
              <button className="modal-close" onClick={() => setShowAddUser(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="checkout-section">
                <label>Username *</label>
                <input className="form-input" placeholder="username" value={newUser.username}
                  onChange={e => setNewUser({ ...newUser, username: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Password *</label>
                <input className="form-input" type="password" placeholder="password" value={newUser.password}
                  onChange={e => setNewUser({ ...newUser, password: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Full Name *</label>
                <input className="form-input" placeholder="Full name" value={newUser.full_name}
                  onChange={e => setNewUser({ ...newUser, full_name: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Role</label>
                <select className="form-input" value={newUser.role}
                  onChange={e => setNewUser({ ...newUser, role: e.target.value })}>
                  <option value="admin">Admin</option>
                  <option value="cashier">Cashier</option>
                  <option value="waiter">Waiter</option>
                </select>
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setShowAddUser(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAddUser}>Add</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
