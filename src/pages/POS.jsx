import React, { useState, useEffect, useCallback } from 'react'

const DEFAULT_ITEMS = [
  { category_id: 1, category_name: 'Chai', id: 1, name: 'Regular Chai', name_urdu: 'ریگولر چائے', price: 30, prep_time: 3 },
  { category_id: 1, category_name: 'Chai', id: 2, name: 'Kehwa', name_urdu: 'کھوا', price: 40, prep_time: 5 },
  { category_id: 1, category_name: 'Chai', id: 3, name: 'Doodh Patti', name_urdu: 'دودھ پتی چائے', price: 50, prep_time: 4 },
  { category_id: 1, category_name: 'Chai', id: 4, name: 'Green Tea', name_urdu: 'گرین ٹی', price: 40, prep_time: 3 },
  { category_id: 1, category_name: 'Chai', id: 5, name: 'Special Chai', name_urdu: 'اسپیشل چائے', price: 60, prep_time: 5 },
  { category_id: 2, category_name: 'Snacks', id: 9, name: 'Samosa', name_urdu: 'سموسہ', price: 30, prep_time: 5 },
  { category_id: 2, category_name: 'Snacks', id: 10, name: 'Pakora', name_urdu: 'پکوڑے', price: 40, prep_time: 8 },
  { category_id: 2, category_name: 'Snacks', id: 11, name: 'Bun Kabab', name_urdu: 'بن کباب', price: 60, prep_time: 6 },
  { category_id: 3, category_name: 'Breakfast', id: 17, name: 'Halwa Puri', name_urdu: 'حلوہ پوری', price: 80, prep_time: 10 },
  { category_id: 3, category_name: 'Breakfast', id: 18, name: 'Naan Chanay', name_urdu: 'نان چنے', price: 90, prep_time: 8 },
  { category_id: 6, category_name: 'Drinks', id: 33, name: 'Cold Drink', name_urdu: 'کولڈ ڈرنک', price: 40, prep_time: 1 },
  { category_id: 6, category_name: 'Drinks', id: 34, name: 'Water Bottle', name_urdu: 'واٹر بوتل', price: 30, prep_time: 1 },
  { category_id: 6, category_name: 'Drinks', id: 35, name: 'Lassi (Sweet)', name_urdu: 'میٹھی لسی', price: 60, prep_time: 3 },
  { category_id: 7, category_name: 'Desserts', id: 39, name: 'Gulab Jamun', name_urdu: 'گلاب جامن', price: 60, prep_time: 2 },
  { category_id: 7, category_name: 'Desserts', id: 40, name: 'Kheer', name_urdu: 'کھیر', price: 80, prep_time: 2 },
]

const DEFAULT_CATS = [
  { id: 1, name: 'Chai' }, { id: 2, name: 'Snacks' },
  { id: 3, name: 'Breakfast' }, { id: 6, name: 'Drinks' },
  { id: 7, name: 'Desserts' },
]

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

export default function POS({ user }) {
  const [menuData, setMenuData] = useState({ items: DEFAULT_ITEMS, categories: DEFAULT_CATS })
  const [activeCategory, setActiveCategory] = useState(DEFAULT_CATS[0]?.id)
  const [cart, setCart] = useState([])
  const [orderType, setOrderType] = useState('dine-in')
  const [selectedTable, setSelectedTable] = useState('')
  const [tables, setTables] = useState([])
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [riderId, setRiderId] = useState('')
  const [riders, setRiders] = useState([])
  const [checkingOut, setCheckingOut] = useState(false)
  const [showCart, setShowCart] = useState(false)
  const [showCheckout, setShowCheckout] = useState(false)
  const { addToast, ToastDisplay } = useToast()
  const [lastToken, setLastToken] = useState(0)
  const [invoice, setInvoice] = useState(null)

  useEffect(() => {
    if (window.api) {
      window.api.getMenu().then(data => {
        if (data && data.items && data.items.length > 0) {
          setMenuData(data)
          setActiveCategory(data.categories[0]?.id)
        }
      }).catch(() => {})
      window.api.getLatestToken().then(t => setLastToken(t || 0)).catch(() => {})
      window.api.getRiders().then(setRiders).catch(() => {})
      window.api.getTables().then(tables => {
        setTables(tables.filter(t => t.status === 'empty'))
      }).catch(() => {})
    }
  }, [])

  const filteredItems = menuData.items.filter(i => i.category_id === activeCategory)

  const addToCart = (item) => {
    setCart(prev => {
      const existing = prev.find(i => i.menu_item_id === item.id)
      if (existing) {
        return prev.map(i =>
          i.menu_item_id === item.id
            ? { ...i, quantity: i.quantity + 1, total: (i.quantity + 1) * i.price }
            : i
        )
      }
      return [...prev, { menu_item_id: item.id, label: item.name, name_urdu: item.name_urdu, price: item.price, quantity: 1, total: item.price }]
    })
  }

  const updateQty = (index, delta) => {
    setCart(prev => {
      const item = prev[index]
      const newQty = item.quantity + delta
      if (newQty <= 0) return prev.filter((_, i) => i !== index)
      const updated = [...prev]
      updated[index] = { ...item, quantity: newQty, total: newQty * item.price }
      return updated
    })
  }

  const removeItem = (index) => {
    setCart(prev => prev.filter((_, i) => i !== index))
  }

  const subtotal = cart.reduce((sum, i) => sum + i.total, 0)
  const total = subtotal

  const clearCart = () => {
    setCart([])
    setCustomerName('')
    setCustomerPhone('')
    setDeliveryAddress('')
    setRiderId('')
    setSelectedTable('')
  }

  const handleCheckout = async () => {
    if (cart.length === 0) { addToast('Cart is empty!', 'error'); return }
    if (orderType === 'dine-in' && !selectedTable) { addToast('Select a table for Dine-in!', 'error'); return }
    if (orderType === 'delivery' && !riderId) { addToast('Select a rider for delivery!', 'error'); return }
    setCheckingOut(true)
    try {
      const orderData = {
        order_type: orderType,
        table_id: orderType === 'dine-in' && selectedTable ? parseInt(selectedTable) : null,
        customer_name: customerName || null,
        customer_phone: customerPhone || null,
        delivery_address: deliveryAddress || null,
        rider_id: riderId ? parseInt(riderId) : null,
        items: cart,
        payment_method: paymentMethod,
        subtotal, tax: 0, discount: 0, total, notes: null,
      }
      let result
      if (window.api) {
        result = await window.api.createOrder(orderData)
        if (!result || result.error) { addToast('Error: ' + (result?.error || 'Unknown error'), 'error'); setCheckingOut(false); return }
      } else {
        const token = lastToken + 1
        result = { orderNumber: 'ORD-DEMO-' + token, tokenNumber: token }
      }
      setInvoice({
        orderNumber: result.orderNumber, tokenNumber: result.tokenNumber,
        orderType, paymentMethod, items: cart, subtotal, total,
        customerName, customerPhone, date: new Date().toLocaleString('en-PK'),
      })
      if (result.tokenNumber != null) setLastToken(result.tokenNumber)
      addToast(`Token #${result.tokenNumber} generated!`, 'success')
      clearCart()
      setShowCart(false)
      setShowCheckout(false)
    } catch (err) { addToast('Checkout failed: ' + err.message, 'error') }
    setCheckingOut(false)
  }

  const printReceipt = () => {
    if (!invoice) return
    const w = window.open('', '_blank', 'width=400,height=600')
    if (!w) { addToast('Popup blocked!', 'error'); return }
    const typeLabel = invoice.orderType === 'dine-in' ? 'Dine-In' : invoice.orderType === 'takeaway' ? 'Takeaway' : 'Delivery'
    const payLabel = { cash: 'Cash', jazzcash: 'JazzCash', easypaisa: 'EasyPaisa', card: 'Card' }[invoice.paymentMethod] || invoice.paymentMethod
    w.document.write(`<!DOCTYPE html><html><head><title>Receipt</title><style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Courier New',monospace;padding:16px;max-width:340px;margin:0 auto;color:#000}.center{text-align:center}.bold{font-weight:bold}.line{border-top:1px dashed #000;margin:8px 0}.line2{border-top:2px solid #000;margin:8px 0}table{width:100%;border-collapse:collapse}td{padding:3px 0;font-size:13px}.item-row td{border-bottom:1px dotted #ccc}.total-row td{border-top:2px solid #000;font-weight:bold;font-size:15px;padding-top:6px}h2{font-size:18px;letter-spacing:1px}.small{font-size:11px;color:#555}.token-big{font-size:28px;font-weight:bold;color:#f59e0b;text-align:center;margin:10px 0;border:2px dashed #f59e0b;padding:10px}</style></head><body><div class="center"><h2>CHAI DHABA</h2><p class="small">Main Bazaar, Lahore</p><p class="small">Tel: 0300-1234567</p></div><div class="line2"></div><table><tr><td class="bold">Invoice:</td><td>${invoice.orderNumber}</td></tr><tr><td class="bold">Date:</td><td>${invoice.date}</td></tr><tr><td class="bold">Type:</td><td>${typeLabel}</td></tr><tr><td class="bold">Payment:</td><td>${payLabel}</td></tr></table><div class="line"></div><div class="token-big">TOKEN #${invoice.tokenNumber}</div><div class="line"></div><table><tr><td class="bold">Item</td><td class="bold" style="text-align:center">Qty</td><td class="bold" style="text-align:right">Amount</td></tr>${invoice.items.map(it => `<tr class="item-row"><td>${it.label}</td><td style="text-align:center">${it.quantity}</td><td style="text-align:right">Rs. ${it.total.toLocaleString()}</td></tr>`).join('')}<tr class="total-row"><td colspan="2">TOTAL</td><td style="text-align:right">Rs. ${invoice.total.toLocaleString()}</td></tr></table><div class="line2"></div><div class="center"><p class="bold">Shukriya! Phir aayiyega!</p><div class="line"></div><p class="small">Chai Dhaba POS</p></div></body></html>`)
    w.document.close()
  }

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0)

  return (
    <div className="pos-page">
      {ToastDisplay}

      {invoice && (
        <div className="modal-overlay" onClick={() => setInvoice(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-top">
              <h5>Order Confirmed!</h5>
              <button className="modal-close" onClick={() => setInvoice(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="invoice-token">#{invoice.tokenNumber}</div>
              <div className="invoice-id">{invoice.orderNumber}</div>
              <div className="invoice-items">
                {invoice.items.map((it, i) => (
                  <div key={i} className="invoice-row">
                    <span>{it.label} × {it.quantity}</span>
                    <span>Rs. {it.total.toLocaleString()}</span>
                  </div>
                ))}
              </div>
              <div className="invoice-total">
                <span>Total</span>
                <span>Rs. {invoice.total.toLocaleString()}</span>
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setInvoice(null)}>Close</button>
              <button className="btn-primary" onClick={printReceipt}>🖨️ Print</button>
            </div>
          </div>
        </div>
      )}

      {showCheckout && (
        <div className="modal-overlay" onClick={() => setShowCheckout(false)}>
          <div className="modal-box checkout-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-top">
              <h5>Complete Order</h5>
              <button className="modal-close" onClick={() => setShowCheckout(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="checkout-section">
                <label>Order Type</label>
                <div className="type-btns">
                  {['dine-in', 'takeaway', 'delivery'].map(t => (
                    <button key={t} className={`type-btn ${orderType === t ? 'active' : ''}`}
                      onClick={() => setOrderType(t)}>
                      {t === 'dine-in' ? '🍽️' : t === 'takeaway' ? '🥡' : '🛵'} {t}
                    </button>
                  ))}
                </div>
              </div>

              {orderType === 'dine-in' && (
                <div className="checkout-section">
                  <label>Select Table</label>
                  <select className="form-input" value={selectedTable} onChange={e => setSelectedTable(e.target.value)}>
                    <option value="">Select Table</option>
                    {tables.map(t => <option key={t.id} value={t.id}>Table {t.table_number} ({t.capacity} seats)</option>)}
                  </select>
                </div>
              )}

              {orderType === 'delivery' && (
                <div className="checkout-section">
                  <label>Customer Details</label>
                  <input className="form-input" placeholder="Name" value={customerName} onChange={e => setCustomerName(e.target.value)} />
                  <input className="form-input" placeholder="Phone" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} />
                  <input className="form-input" placeholder="Address" value={deliveryAddress} onChange={e => setDeliveryAddress(e.target.value)} />
                  <select className="form-input" value={riderId} onChange={e => setRiderId(e.target.value)}>
                    <option value="">Select Rider</option>
                    {riders.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
              )}

              {orderType === 'takeaway' && (
                <div className="checkout-section">
                  <label>Customer Name (optional)</label>
                  <input className="form-input" placeholder="Name" value={customerName} onChange={e => setCustomerName(e.target.value)} />
                </div>
              )}

              <div className="checkout-section">
                <label>Payment Method</label>
                <div className="pay-btns">
                  {[{ k: 'cash', i: '💵', l: 'Cash' }, { k: 'jazzcash', i: '📱', l: 'JazzCash' }, { k: 'easypaisa', i: '📱', l: 'EasyPaisa' }, { k: 'card', i: '💳', l: 'Card' }].map(pm => (
                    <button key={pm.k} className={`pay-btn ${paymentMethod === pm.k ? 'active' : ''}`}
                      onClick={() => setPaymentMethod(pm.k)}>
                      <span>{pm.i}</span><span>{pm.l}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="checkout-total">
                <span>Total</span>
                <span>Rs. {total.toLocaleString()}</span>
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setShowCheckout(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleCheckout} disabled={checkingOut}>
                {checkingOut ? 'Processing...' : `Pay Rs. ${total.toLocaleString()}`}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="pos-menu">
        <div className="pos-menu-header">
          <h1>Menu</h1>
          <button className="cart-fab" onClick={() => setShowCart(true)}>
            🛒
            {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
          </button>
        </div>

        <div className="category-tabs">
          {menuData.categories.map(cat => (
            <button key={cat.id}
              className={`category-tab ${activeCategory === cat.id ? 'active' : ''}`}
              onClick={() => setActiveCategory(cat.id)}>
              {cat.name}
            </button>
          ))}
        </div>

        <div className="menu-grid">
          {filteredItems.map(item => (
            <div key={item.id} className="menu-card" onClick={() => addToCart(item)}>
              <div className="menu-card-top">
                <div className="menu-card-name">{item.name}</div>
                <div className="menu-card-urdu">{item.name_urdu}</div>
              </div>
              <div className="menu-card-price">Rs. {item.price}</div>
            </div>
          ))}
        </div>
      </div>

      <div className={`cart-panel ${showCart ? 'open' : ''}`}>
        <div className="cart-panel-header">
          <h5>🛒 Order</h5>
          <div className="cart-panel-actions">
            <span className="cart-count">{cartCount} items</span>
            <button className="cart-close" onClick={() => setShowCart(false)}>✕</button>
          </div>
        </div>

        <div className="order-type-section">
          <div className="type-btns">
            {['dine-in', 'takeaway', 'delivery'].map(t => (
              <button key={t} className={`type-btn ${orderType === t ? 'active' : ''}`}
                onClick={() => setOrderType(t)}>
                {t === 'dine-in' ? '🍽️' : t === 'takeaway' ? '🥡' : '🛵'} {t}
              </button>
            ))}
          </div>
        </div>

        <div className="cart-items-list">
          {cart.length === 0 ? (
            <div className="empty-cart">
              <div className="empty-icon">🛒</div>
              <div className="empty-text">Cart is empty</div>
              <div className="empty-sub">Tap items to add</div>
            </div>
          ) : (
            cart.map((item, idx) => (
              <div key={idx} className="cart-row">
                <div className="cart-row-info">
                  <div className="cart-row-name">{item.label}</div>
                  <div className="cart-row-price">Rs. {item.price} each</div>
                </div>
                <div className="cart-row-qty">
                  <button className="qty-btn minus" onClick={() => updateQty(idx, -1)}>−</button>
                  <span className="qty-num">{item.quantity}</span>
                  <button className="qty-btn plus" onClick={() => updateQty(idx, 1)}>+</button>
                </div>
                <div className="cart-row-total">Rs. {item.total.toLocaleString()}</div>
                <button className="cart-row-remove" onClick={() => removeItem(idx)}>✕</button>
              </div>
            ))
          )}
        </div>

        <div className="cart-panel-footer">
          <div className="cart-total">
            <span>Total</span>
            <span>Rs. {total.toLocaleString()}</span>
          </div>
          <button className="checkout-btn" onClick={() => setShowCheckout(true)} disabled={cart.length === 0}>
            Proceed to Pay
          </button>
          {cart.length > 0 && (
            <button className="clear-btn" onClick={clearCart}>Clear Cart</button>
          )}
        </div>
      </div>

      {showCart && <div className="cart-overlay" onClick={() => setShowCart(false)} />}
    </div>
  )
}
