import React, { useState, useEffect } from 'react'

export default function Orders() {
  const [orders, setOrders] = useState([])
  const [filter, setFilter] = useState('all')
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [orderItems, setOrderItems] = useState([])

  const loadOrders = () => {
    if (window.api) {
      window.api.getTodayOrders().then(setOrders).catch(() => {})
    }
  }

  useEffect(() => { loadOrders() }, [])

  const handleStatusChange = async (orderId, status) => {
    if (window.api) {
      await window.api.updateOrderStatus({ orderId, status })
      loadOrders()
    }
  }

  const handleViewItems = async (order) => {
    setSelectedOrder(order)
    if (window.api) {
      const items = await window.api.getOrderItems(order.id)
      setOrderItems(items)
    }
  }

  const filtered = filter === 'all' ? orders : orders.filter(o => o.order_status === filter)
  const statusCounts = {
    all: orders.length,
    pending: orders.filter(o => o.order_status === 'pending').length,
    preparing: orders.filter(o => o.order_status === 'preparing').length,
    ready: orders.filter(o => o.order_status === 'ready').length,
    completed: orders.filter(o => o.order_status === 'completed').length,
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Today's Orders</h2>
      </div>

      <div className="status-tabs">
        {['all', 'pending', 'preparing', 'ready', 'completed'].map(s => (
          <button key={s} className={`category-tab ${filter === s ? 'active' : ''}`}
            onClick={() => setFilter(s)}>
            {s.charAt(0).toUpperCase() + s.slice(1)} ({statusCounts[s]})
          </button>
        ))}
      </div>

      <div className="orders-list">
        {filtered.length === 0 ? (
          <div className="empty-state">No orders found</div>
        ) : (
          filtered.map(order => (
            <div key={order.id} className="order-card" onClick={() => handleViewItems(order)}>
              <div className="order-card-header">
                <span className="order-token">#{order.token_number}</span>
                <span className={`badge badge-${order.order_status}`}>{order.order_status}</span>
              </div>
              <div className="order-card-body">
                <div className="order-info-row">
                  <span className="label">Type:</span>
                  <span className="value">{order.order_type}</span>
                </div>
                {order.table_number && (
                  <div className="order-info-row">
                    <span className="label">Table:</span>
                    <span className="value">{order.table_number}</span>
                  </div>
                )}
                <div className="order-info-row">
                  <span className="label">Total:</span>
                  <span className="value amount">Rs. {order.total?.toLocaleString()}</span>
                </div>
                <div className="order-info-row">
                  <span className="label">Payment:</span>
                  <span className="value">{order.payment_method}</span>
                </div>
                <div className="order-info-row">
                  <span className="label">Time:</span>
                  <span className="value">{new Date(order.created_at).toLocaleTimeString()}</span>
                </div>
              </div>
              <div className="order-card-footer">
                {order.order_status === 'pending' && (
                  <button className="btn btn-sm btn-warning" onClick={(e) => { e.stopPropagation(); handleStatusChange(order.id, 'preparing') }}>Start Preparing</button>
                )}
                {order.order_status === 'preparing' && (
                  <button className="btn btn-sm btn-success" onClick={(e) => { e.stopPropagation(); handleStatusChange(order.id, 'ready') }}>Mark Ready</button>
                )}
                {order.order_status === 'ready' && (
                  <button className="btn btn-sm btn-primary" onClick={(e) => { e.stopPropagation(); handleStatusChange(order.id, 'completed') }}>Complete</button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {selectedOrder && (
        <div className="modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-top">
              <h5>Order #{selectedOrder.token_number}</h5>
              <button className="modal-close" onClick={() => setSelectedOrder(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="order-detail-info">
                <p><strong>Order #:</strong> {selectedOrder.order_number}</p>
                <p><strong>Type:</strong> {selectedOrder.order_type}</p>
                {selectedOrder.table_number && <p><strong>Table:</strong> {selectedOrder.table_number}</p>}
                <p><strong>Payment:</strong> {selectedOrder.payment_method}</p>
                <p><strong>Status:</strong> {selectedOrder.order_status}</p>
                <p><strong>Time:</strong> {new Date(selectedOrder.created_at).toLocaleString()}</p>
              </div>
              <div className="order-items-detail">
                <h6>Items</h6>
                {orderItems.map(item => (
                  <div key={item.id} className="detail-item-row">
                    <span>{item.item_name} × {item.quantity}</span>
                    <span>Rs. {item.total}</span>
                  </div>
                ))}
                <div className="detail-total-row">
                  <span>Total</span>
                  <span>Rs. {selectedOrder.total?.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
