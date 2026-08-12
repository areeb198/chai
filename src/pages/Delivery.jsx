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

export default function Delivery() {
  const [riders, setRiders] = useState([])
  const [deliveries, setDeliveries] = useState([])
  const [showAddRider, setShowAddRider] = useState(false)
  const [newRider, setNewRider] = useState({ name: '', phone: '', vehicle: 'Motorcycle' })
  const { addToast, ToastDisplay } = useToast()

  const loadData = () => {
    if (window.api) {
      window.api.getRiders().then(setRiders).catch(() => {})
      window.api.getTodayDeliveries().then(setDeliveries).catch(() => {})
    }
  }

  useEffect(() => { loadData() }, [])

  const handleAddRider = async () => {
    if (!newRider.name) { addToast('Enter rider name!', 'error'); return }
    try {
      if (window.api) {
        const result = await window.api.addRider(newRider)
        if (result && result.success) {
          addToast('Rider added!', 'success')
          setShowAddRider(false)
          setNewRider({ name: '', phone: '', vehicle: 'Motorcycle' })
          loadData()
        } else {
          addToast(result?.error || 'Failed to add rider', 'error')
        }
      }
    } catch (err) {
      addToast('Error: ' + err.message, 'error')
    }
  }

  const handleUpdateDelivery = async (deliveryId, status) => {
    try {
      if (window.api) {
        const result = await window.api.updateDelivery({ deliveryId, status })
        if (result && result.success) {
          addToast('Status updated!', 'success')
          loadData()
        }
      }
    } catch (err) {
      addToast('Error: ' + err.message, 'error')
    }
  }

  return (
    <div className="page-container">
      {ToastDisplay}
      <div className="page-header">
        <h2>Delivery Management</h2>
        <button className="btn btn-primary" onClick={() => setShowAddRider(true)}>+ Add Rider</button>
      </div>

      <div className="section-grid">
        <div className="section-card">
          <h3>Riders</h3>
          <div className="riders-list">
            {riders.map(r => (
              <div key={r.id} className="rider-card">
                <div className="rider-avatar">{r.name.charAt(0)}</div>
                <div className="rider-info">
                  <strong>{r.name}</strong>
                  <span>{r.phone}</span>
                  <span>{r.vehicle}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="section-card">
          <h3>Today's Deliveries</h3>
          <div className="deliveries-list">
            {deliveries.length === 0 ? (
              <div className="empty-state">No deliveries today</div>
            ) : (
              deliveries.map(d => (
                <div key={d.id} className="delivery-card">
                  <div className="delivery-header">
                    <span className="order-num">{d.order_number}</span>
                    <span className={`badge badge-${d.status}`}>{d.status}</span>
                  </div>
                  <div className="delivery-info">
                    <p><strong>Customer:</strong> {d.customer_name}</p>
                    <p><strong>Phone:</strong> {d.customer_phone}</p>
                    <p><strong>Address:</strong> {d.delivery_address}</p>
                    <p><strong>Rider:</strong> {d.rider_name}</p>
                    <p><strong>Amount:</strong> Rs. {d.total}</p>
                  </div>
                  <div className="delivery-actions">
                    {d.status === 'assigned' && (
                      <button className="btn btn-sm btn-warning" onClick={() => handleUpdateDelivery(d.id, 'picked_up')}>Picked Up</button>
                    )}
                    {d.status === 'picked_up' && (
                      <button className="btn btn-sm btn-success" onClick={() => handleUpdateDelivery(d.id, 'delivered')}>Delivered</button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {showAddRider && (
        <div className="modal-overlay" onClick={() => setShowAddRider(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-top">
              <h5>Add Rider</h5>
              <button className="modal-close" onClick={() => setShowAddRider(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="checkout-section">
                <label>Name</label>
                <input className="form-input" placeholder="Rider name" value={newRider.name}
                  onChange={e => setNewRider({ ...newRider, name: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Phone</label>
                <input className="form-input" placeholder="0300-1234567" value={newRider.phone}
                  onChange={e => setNewRider({ ...newRider, phone: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Vehicle</label>
                <select className="form-input" value={newRider.vehicle}
                  onChange={e => setNewRider({ ...newRider, vehicle: e.target.value })}>
                  <option value="Motorcycle">Motorcycle</option>
                  <option value="Bicycle">Bicycle</option>
                  <option value="Car">Car</option>
                </select>
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setShowAddRider(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAddRider}>Add</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
