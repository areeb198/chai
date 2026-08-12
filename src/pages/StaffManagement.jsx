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

export default function StaffManagement() {
  const [staff, setStaff] = useState([])
  const [showAdd, setShowAdd] = useState(false)
  const [editStaff, setEditStaff] = useState(null)
  const [newStaff, setNewStaff] = useState({ name: '', role: 'waiter', shift_timing: '', daily_wage: '', phone: '' })
  const [filterRole, setFilterRole] = useState('all')
  const { addToast, ToastDisplay } = useToast()

  const loadStaff = () => {
    if (window.api) {
      window.api.getStaff().then(setStaff).catch(() => {})
    }
  }

  useEffect(() => { loadStaff() }, [])

  const handleAdd = async () => {
    if (!newStaff.name) { addToast('Enter staff name!', 'error'); return }
    if (window.api) {
      const result = await window.api.addStaff({ ...newStaff, daily_wage: parseFloat(newStaff.daily_wage) || 0 })
      if (result.success) {
        addToast('Staff added!', 'success')
        setShowAdd(false)
        setNewStaff({ name: '', role: 'waiter', shift_timing: '', daily_wage: '', phone: '' })
        loadStaff()
      }
    }
  }

  const handleUpdate = async () => {
    if (!editStaff.name) { addToast('Enter staff name!', 'error'); return }
    if (window.api) {
      const result = await window.api.updateStaff(editStaff)
      if (result.success) {
        addToast('Staff updated!', 'success')
        setEditStaff(null)
        loadStaff()
      }
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this staff member?')) return
    if (window.api) {
      const result = await window.api.deleteStaff(id)
      if (result.success) {
        addToast('Staff deleted!', 'info')
        loadStaff()
      }
    }
  }

  const filteredStaff = filterRole === 'all' ? staff : staff.filter(s => s.role === filterRole)
  const roles = ['all', 'waiter', 'cashier', 'cook', 'delivery_boy']

  return (
    <div className="page-container">
      {ToastDisplay}

      <div className="page-header">
        <h2>Staff Management</h2>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>+ Add Staff</button>
      </div>

      <div className="status-tabs">
        {roles.map(r => (
          <button key={r} className={`category-tab ${filterRole === r ? 'active' : ''}`}
            onClick={() => setFilterRole(r)}>
            {r.charAt(0).toUpperCase() + r.slice(1).replace('_', ' ')} ({r === 'all' ? staff.length : staff.filter(s => s.role === r).length})
          </button>
        ))}
      </div>

      <div className="staff-grid">
        {filteredStaff.map(s => (
          <div key={s.id} className="staff-card">
            <div className="staff-avatar">{s.name.charAt(0)}</div>
            <div className="staff-info">
              <h4>{s.name}</h4>
              <p className="staff-role">{s.role}</p>
              {s.phone && <p className="staff-phone">{s.phone}</p>}
              {s.shift_timing && <p className="staff-shift">{s.shift_timing}</p>}
              <p className="staff-wage">Rs. {s.daily_wage}/day</p>
            </div>
            <div className="staff-actions">
              <button className="btn btn-sm btn-outline" onClick={() => setEditStaff(s)}>Edit</button>
              <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(s.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      {showAdd && (
        <div className="modal-overlay" onClick={() => setShowAdd(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-top">
              <h5>Add Staff</h5>
              <button className="modal-close" onClick={() => setShowAdd(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="checkout-section">
                <label>Name *</label>
                <input className="form-input" placeholder="Name" value={newStaff.name}
                  onChange={e => setNewStaff({ ...newStaff, name: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Role</label>
                <select className="form-input" value={newStaff.role}
                  onChange={e => setNewStaff({ ...newStaff, role: e.target.value })}>
                  <option value="waiter">Waiter</option>
                  <option value="cashier">Cashier</option>
                  <option value="cook">Cook</option>
                  <option value="delivery_boy">Delivery Boy</option>
                </select>
              </div>
              <div className="checkout-section">
                <label>Phone</label>
                <input className="form-input" placeholder="0300-1234567" value={newStaff.phone}
                  onChange={e => setNewStaff({ ...newStaff, phone: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Shift Timing</label>
                <input className="form-input" placeholder="e.g. Morning (8AM-2PM)" value={newStaff.shift_timing}
                  onChange={e => setNewStaff({ ...newStaff, shift_timing: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Daily Wage (Rs.)</label>
                <input className="form-input" type="number" placeholder="800" value={newStaff.daily_wage}
                  onChange={e => setNewStaff({ ...newStaff, daily_wage: e.target.value })} />
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setShowAdd(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAdd}>Add</button>
            </div>
          </div>
        </div>
      )}

      {editStaff && (
        <div className="modal-overlay" onClick={() => setEditStaff(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-top">
              <h5>Edit Staff</h5>
              <button className="modal-close" onClick={() => setEditStaff(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="checkout-section">
                <label>Name *</label>
                <input className="form-input" value={editStaff.name}
                  onChange={e => setEditStaff({ ...editStaff, name: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Role</label>
                <select className="form-input" value={editStaff.role}
                  onChange={e => setEditStaff({ ...editStaff, role: e.target.value })}>
                  <option value="waiter">Waiter</option>
                  <option value="cashier">Cashier</option>
                  <option value="cook">Cook</option>
                  <option value="delivery_boy">Delivery Boy</option>
                </select>
              </div>
              <div className="checkout-section">
                <label>Phone</label>
                <input className="form-input" value={editStaff.phone || ''}
                  onChange={e => setEditStaff({ ...editStaff, phone: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Shift Timing</label>
                <input className="form-input" value={editStaff.shift_timing || ''}
                  onChange={e => setEditStaff({ ...editStaff, shift_timing: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Daily Wage (Rs.)</label>
                <input className="form-input" type="number" value={editStaff.daily_wage || 0}
                  onChange={e => setEditStaff({ ...editStaff, daily_wage: parseFloat(e.target.value) || 0 })} />
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setEditStaff(null)}>Cancel</button>
              <button className="btn-primary" onClick={handleUpdate}>Update</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
