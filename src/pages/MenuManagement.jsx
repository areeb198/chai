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

export default function MenuManagement() {
  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([])
  const [activeCategory, setActiveCategory] = useState('all')
  const [showAddItem, setShowAddItem] = useState(false)
  const [showAddCategory, setShowAddCategory] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [newItem, setNewItem] = useState({ name: '', name_urdu: '', price: '', prep_time: 5, category_id: '', special_instructions: '' })
  const [newCategory, setNewCategory] = useState({ name: '', name_urdu: '' })
  const { addToast, ToastDisplay } = useToast()

  const loadData = () => {
    if (window.api) {
      window.api.getMenu().then(data => {
        if (data) {
          setCategories(data.categories || [])
          setItems(data.items || [])
        }
      }).catch(() => {})
    }
  }

  useEffect(() => { loadData() }, [])

  const handleAddCategory = async () => {
    if (!newCategory.name) { addToast('Enter category name!', 'error'); return }
    try {
      if (window.api) {
        const result = await window.api.addCategory({ ...newCategory, sort_order: categories.length + 1 })
        if (result && result.success) {
          addToast('Category added!', 'success')
          setShowAddCategory(false)
          setNewCategory({ name: '', name_urdu: '' })
          loadData()
        } else {
          addToast(result?.error || 'Failed', 'error')
        }
      }
    } catch (err) {
      addToast('Error: ' + err.message, 'error')
    }
  }

  const handleAddItem = async () => {
    if (!newItem.name || !newItem.price || !newItem.category_id) {
      addToast('Fill all required fields!', 'error'); return
    }
    try {
      if (window.api) {
        const result = await window.api.addItem({ ...newItem, category_id: parseInt(newItem.category_id), price: parseFloat(newItem.price) })
        if (result && result.success) {
          addToast('Item added!', 'success')
          setShowAddItem(false)
          setNewItem({ name: '', name_urdu: '', price: '', prep_time: 5, category_id: '', special_instructions: '' })
          loadData()
        } else {
          addToast(result?.error || 'Failed to add item', 'error')
        }
      }
    } catch (err) {
      addToast('Error: ' + err.message, 'error')
    }
  }

  const handleUpdateItem = async () => {
    if (!editItem.name || !editItem.price) {
      addToast('Fill all required fields!', 'error'); return
    }
    try {
      if (window.api) {
        const result = await window.api.updateItem(editItem)
        if (result && result.success) {
          addToast('Item updated!', 'success')
          setEditItem(null)
          loadData()
        } else {
          addToast(result?.error || 'Failed', 'error')
        }
      }
    } catch (err) {
      addToast('Error: ' + err.message, 'error')
    }
  }

  const handleToggleAvailable = async (item) => {
    try {
      if (window.api) {
        await window.api.updateItem({ ...item, is_available: item.is_available ? 0 : 1 })
        loadData()
      }
    } catch (err) {
      addToast('Error: ' + err.message, 'error')
    }
  }

  const handleDeleteItem = async (itemId) => {
    if (!confirm('Delete this item?')) return
    try {
      if (window.api) {
        const result = await window.api.deleteItem(itemId)
        if (result && result.success) {
          addToast('Item deleted!', 'info')
          loadData()
        } else {
          addToast(result?.error || 'Failed', 'error')
        }
      }
    } catch (err) {
      addToast('Error: ' + err.message, 'error')
    }
  }

  const filteredItems = activeCategory === 'all' ? items : items.filter(i => String(i.category_id) === String(activeCategory))

  return (
    <div className="page-container">
      {ToastDisplay}

      <div className="page-header">
        <h2>Menu Management</h2>
        <div className="header-actions">
          <button className="btn btn-outline" onClick={() => setShowAddCategory(true)}>+ Category</button>
          <button className="btn btn-primary" onClick={() => setShowAddItem(true)}>+ Item</button>
        </div>
      </div>

      <div className="category-tabs">
        <button className={`category-tab ${activeCategory === 'all' ? 'active' : ''}`}
          onClick={() => setActiveCategory('all')}>
          All ({items.length})
        </button>
        {categories.map(cat => (
          <button key={cat.id}
            className={`category-tab ${activeCategory === cat.id.toString() ? 'active' : ''}`}
            onClick={() => setActiveCategory(cat.id.toString())}>
            {cat.name} ({items.filter(i => i.category_id === cat.id).length})
          </button>
        ))}
      </div>

      <div className="menu-items-table">
        <table className="table-container">
          <thead>
            <tr>
              <th>Name</th>
              <th>Urdu</th>
              <th>Category</th>
              <th>Price</th>
              <th>Prep Time</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.map(item => (
              <tr key={item.id}>
                <td><strong>{item.name}</strong></td>
                <td>{item.name_urdu}</td>
                <td>{item.category_name}</td>
                <td><strong>Rs. {item.price}</strong></td>
                <td>{item.prep_time} min</td>
                <td>
                  <span className={`badge ${item.is_available ? 'badge-ready' : 'badge-cancelled'}`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => handleToggleAvailable(item)}>
                    {item.is_available ? 'Available' : 'Unavailable'}
                  </span>
                </td>
                <td>
                  <button className="btn btn-sm btn-outline" onClick={() => setEditItem(item)}>Edit</button>
                  <button className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteItem(item.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAddCategory && (
        <div className="modal-overlay" onClick={() => setShowAddCategory(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-top">
              <h5>Add Category</h5>
              <button className="modal-close" onClick={() => setShowAddCategory(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="checkout-section">
                <label>Category Name *</label>
                <input className="form-input" placeholder="e.g. Chai" value={newCategory.name}
                  onChange={e => setNewCategory({ ...newCategory, name: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Urdu Name</label>
                <input className="form-input" placeholder="e.g. چائے" value={newCategory.name_urdu}
                  onChange={e => setNewCategory({ ...newCategory, name_urdu: e.target.value })} />
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setShowAddCategory(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAddCategory}>Add</button>
            </div>
          </div>
        </div>
      )}

      {showAddItem && (
        <div className="modal-overlay" onClick={() => setShowAddItem(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-top">
              <h5>Add Menu Item</h5>
              <button className="modal-close" onClick={() => setShowAddItem(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="checkout-section">
                <label>Category *</label>
                <select className="form-input" value={newItem.category_id}
                  onChange={e => setNewItem({ ...newItem, category_id: e.target.value })}>
                  <option value="">Select Category</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="checkout-section">
                <label>Item Name *</label>
                <input className="form-input" placeholder="e.g. Regular Chai" value={newItem.name}
                  onChange={e => setNewItem({ ...newItem, name: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Urdu Name</label>
                <input className="form-input" placeholder="e.g. ریگولر چائے" value={newItem.name_urdu}
                  onChange={e => setNewItem({ ...newItem, name_urdu: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Price (Rs.) *</label>
                <input className="form-input" type="number" placeholder="30" value={newItem.price}
                  onChange={e => setNewItem({ ...newItem, price: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Prep Time (minutes)</label>
                <input className="form-input" type="number" value={newItem.prep_time}
                  onChange={e => setNewItem({ ...newItem, prep_time: parseInt(e.target.value) || 5 })} />
              </div>
              <div className="checkout-section">
                <label>Special Instructions</label>
                <input className="form-input" placeholder="e.g. Less sugar" value={newItem.special_instructions}
                  onChange={e => setNewItem({ ...newItem, special_instructions: e.target.value })} />
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setShowAddItem(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAddItem}>Add Item</button>
            </div>
          </div>
        </div>
      )}

      {editItem && (
        <div className="modal-overlay" onClick={() => setEditItem(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-top">
              <h5>Edit Item</h5>
              <button className="modal-close" onClick={() => setEditItem(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="checkout-section">
                <label>Item Name *</label>
                <input className="form-input" value={editItem.name}
                  onChange={e => setEditItem({ ...editItem, name: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Urdu Name</label>
                <input className="form-input" value={editItem.name_urdu || ''}
                  onChange={e => setEditItem({ ...editItem, name_urdu: e.target.value })} />
              </div>
              <div className="checkout-section">
                <label>Price (Rs.) *</label>
                <input className="form-input" type="number" value={editItem.price}
                  onChange={e => setEditItem({ ...editItem, price: parseFloat(e.target.value) || 0 })} />
              </div>
              <div className="checkout-section">
                <label>Prep Time (minutes)</label>
                <input className="form-input" type="number" value={editItem.prep_time || 5}
                  onChange={e => setEditItem({ ...editItem, prep_time: parseInt(e.target.value) || 5 })} />
              </div>
              <div className="checkout-section">
                <label>Special Instructions</label>
                <input className="form-input" value={editItem.special_instructions || ''}
                  onChange={e => setEditItem({ ...editItem, special_instructions: e.target.value })} />
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setEditItem(null)}>Cancel</button>
              <button className="btn-primary" onClick={handleUpdateItem}>Update</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
