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

export default function TableDashboard() {
  const [tables, setTables] = useState([])
  const [selectedTable, setSelectedTable] = useState(null)
  const [runningOrder, setRunningOrder] = useState(null)
  const [orderItems, setOrderItems] = useState([])
  const [menuItems, setMenuItems] = useState([])
  const [showAddItem, setShowAddItem] = useState(false)
  const [showAddTable, setShowAddTable] = useState(false)
  const [newTable, setNewTable] = useState({ table_number: '', capacity: 4, location: 'Indoor' })
  const [filterLocation, setFilterLocation] = useState('All')
  const { addToast, ToastDisplay } = useToast()

  const loadTables = () => {
    if (window.api) {
      window.api.getTables().then(setTables).catch(() => {})
    }
  }

  useEffect(() => {
    loadTables()
    if (window.api) {
      window.api.getMenu().then(data => {
        if (data && data.items) setMenuItems(data.items)
      }).catch(() => {})
    }
  }, [])

  const getStatusColor = (status) => {
    switch (status) {
      case 'empty': return 'table-empty'
      case 'occupied': return 'table-occupied'
      case 'reserved': return 'table-reserved'
      default: return 'table-empty'
    }
  }

  const handleTableClick = async (table) => {
    setSelectedTable(table)
    if (table.status === 'occupied') {
      if (window.api) {
        try {
          const order = await window.api.getRunningOrderByTable(table.id)
          if (order) {
            setRunningOrder(order)
            const items = await window.api.getOrderItems(order.id)
            setOrderItems(items || [])
          } else {
            setRunningOrder(null)
            setOrderItems([])
          }
        } catch (err) {
          setRunningOrder(null)
          setOrderItems([])
          addToast('Error loading order: ' + err.message, 'error')
        }
      }
    } else {
      setRunningOrder(null)
      setOrderItems([])
    }
  }

  const handleAddItem = async (menuItem) => {
    if (!runningOrder) return
    const item = {
      menu_item_id: menuItem.id,
      quantity: 1,
      price: menuItem.price,
      total: menuItem.price,
    }
    try {
      if (window.api) {
        const result = await window.api.addOrderItem({ orderId: runningOrder.id, item })
        if (result && result.success) {
          addToast(`${menuItem.name} added!`, 'success')
          const items = await window.api.getOrderItems(runningOrder.id)
          setOrderItems(items || [])
          const newTotal = (items || []).reduce((sum, i) => sum + i.total, 0)
          setRunningOrder({ ...runningOrder, total: newTotal })
        }
      }
    } catch (err) {
      addToast('Error adding item: ' + err.message, 'error')
    }
    setShowAddItem(false)
  }

  const handleRemoveItem = async (orderItem) => {
    if (!runningOrder) return
    try {
      if (window.api) {
        const result = await window.api.removeOrderItem({ orderItemId: orderItem.id, orderId: runningOrder.id, itemTotal: orderItem.total })
        if (result && result.success) {
          addToast('Item removed!', 'info')
          const items = await window.api.getOrderItems(runningOrder.id)
          setOrderItems(items || [])
          const newTotal = (items || []).reduce((sum, i) => sum + i.total, 0)
          setRunningOrder({ ...runningOrder, total: newTotal })
        }
      }
    } catch (err) {
      addToast('Error removing item: ' + err.message, 'error')
    }
  }

  const handleCloseTable = async () => {
    if (!runningOrder || !selectedTable) return
    try {
      if (window.api) {
        const result = await window.api.closeTable({ orderId: runningOrder.id, tableId: selectedTable.id })
        if (result && result.success) {
          addToast(`Table ${selectedTable.table_number} closed!`, 'success')
          setSelectedTable(null)
          setRunningOrder(null)
          setOrderItems([])
          loadTables()
        }
      }
    } catch (err) {
      addToast('Error closing table: ' + err.message, 'error')
    }
  }

  const handleAddTable = async () => {
    if (!newTable.table_number) { addToast('Enter table number!', 'error'); return }
    try {
      if (window.api) {
        const result = await window.api.addTable(newTable)
        if (result && result.success) {
          addToast('Table added!', 'success')
          setShowAddTable(false)
          setNewTable({ table_number: '', capacity: 4, location: 'Indoor' })
          loadTables()
        } else {
          addToast(result?.error || 'Failed', 'error')
        }
      }
    } catch (err) {
      addToast('Error adding table: ' + err.message, 'error')
    }
  }

  const filteredTables = filterLocation === 'All' ? tables : tables.filter(t => t.location === filterLocation)
  const locations = ['All', ...new Set(tables.map(t => t.location))]

  return (
    <div className="page-container">
      {ToastDisplay}

      <div className="page-header">
        <h2>Table Dashboard</h2>
        <button className="btn btn-primary" onClick={() => setShowAddTable(true)}>+ Add Table</button>
      </div>

      <div className="location-tabs">
        {locations.map(loc => (
          <button key={loc} className={`category-tab ${filterLocation === loc ? 'active' : ''}`}
            onClick={() => setFilterLocation(loc)}>
            {loc}
          </button>
        ))}
      </div>

      <div className="table-legend">
        <span className="legend-item"><span className="legend-dot empty"></span> Empty</span>
        <span className="legend-item"><span className="legend-dot occupied"></span> Occupied</span>
        <span className="legend-item"><span className="legend-dot reserved"></span> Reserved</span>
      </div>

      <div className="tables-grid">
        {filteredTables.map(table => (
          <div key={table.id}
            className={`table-card ${getStatusColor(table.status)} ${selectedTable?.id === table.id ? 'selected' : ''}`}
            onClick={() => handleTableClick(table)}>
            <div className="table-number">{table.table_number}</div>
            <div className="table-capacity">{table.capacity} seats</div>
            <div className="table-status">{table.status}</div>
            <div className="table-location">{table.location}</div>
          </div>
        ))}
      </div>

      {selectedTable && (
        <div className="table-detail-panel">
          <div className="detail-header">
            <h3>Table {selectedTable.table_number}</h3>
            <button className="btn-close" onClick={() => { setSelectedTable(null); setRunningOrder(null); setOrderItems([]) }}>✕</button>
          </div>
          <div className="detail-info">
            <p>Capacity: {selectedTable.capacity} seats</p>
            <p>Location: {selectedTable.location}</p>
            <p>Status: <span className={`badge badge-${selectedTable.status}`}>{selectedTable.status}</span></p>
          </div>

          {runningOrder ? (
            <div className="running-order">
              <div className="running-order-header">
                <h4>Running Order</h4>
                <span className="order-total">Rs. {runningOrder.total?.toLocaleString()}</span>
              </div>
              <div className="order-items-list">
                {orderItems.map(item => (
                  <div key={item.id} className="order-item-row">
                    <div className="item-info">
                      <span className="item-name">{item.item_name}</span>
                      <span className="item-qty">× {item.quantity}</span>
                    </div>
                    <div className="item-actions">
                      <span className="item-total">Rs. {item.total}</span>
                      <button className="btn-remove" onClick={() => handleRemoveItem(item)}>✕</button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="running-order-actions">
                <button className="btn btn-success" onClick={() => setShowAddItem(true)}>+ Add Item</button>
                <button className="btn btn-primary" onClick={handleCloseTable}>Close & Pay</button>
              </div>
            </div>
          ) : (
            <div className="empty-order">
              <p>No running order</p>
              <button className="btn btn-success" onClick={() => setShowAddItem(true)}>+ Start Order</button>
            </div>
          )}
        </div>
      )}

      {showAddItem && (
        <div className="modal-overlay" onClick={() => setShowAddItem(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-top">
              <h5>Add Item</h5>
              <button className="modal-close" onClick={() => setShowAddItem(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="menu-items-list">
                {menuItems.filter(i => i.is_available).map(item => (
                  <div key={item.id} className="menu-item-row" onClick={() => handleAddItem(item)}>
                    <span>{item.name}</span>
                    <span className="price">Rs. {item.price}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {showAddTable && (
        <div className="modal-overlay" onClick={() => setShowAddTable(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-top">
              <h5>Add Table</h5>
              <button className="modal-close" onClick={() => setShowAddTable(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="checkout-section">
                <label>Table Number</label>
                <input className="form-input" placeholder="e.g. T10" value={newTable.table_number}
                  onChange={e => setNewTable({ ...newTable, table_number: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Capacity</label>
                <select className="form-input" value={newTable.capacity}
                  onChange={e => setNewTable({ ...newTable, capacity: parseInt(e.target.value) })}>
                  <option value={2}>2 Seats</option>
                  <option value={4}>4 Seats</option>
                  <option value={6}>6 Seats</option>
                  <option value={8}>8 Seats</option>
                </select>
              </div>
              <div className="checkout-section">
                <label>Location</label>
                <select className="form-input" value={newTable.location}
                  onChange={e => setNewTable({ ...newTable, location: e.target.value })}>
                  <option value="Indoor">Indoor</option>
                  <option value="Outdoor">Outdoor</option>
                  <option value="VIP">VIP</option>
                </select>
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setShowAddTable(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAddTable}>Add Table</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
