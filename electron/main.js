const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const { initDatabase, getDb, closeDatabase } = require('./database')
const { startLiveServer, stopLiveServer, getLocalIP } = require('./liveserver')

let mainWindow = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 600,
    title: 'Chai Dhaba POS System',
    icon: path.join(__dirname, '../public/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    autoHideMenuBar: true,
    show: false,
  })

  const isDev = process.argv.includes('--dev') || !app.isPackaged

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools({ mode: 'bottom' })
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(async () => {
  try {
    await initDatabase()
    startLiveServer(getDb)
    createWindow()
    registerIpcHandlers()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  } catch (err) {
    console.error('Failed to initialize:', err)
  }
})

app.on('window-all-closed', () => {
  closeDatabase()
  stopLiveServer()
  if (process.platform !== 'darwin') app.quit()
})

let db = null

function registerIpcHandlers() {
  db = getDb()

  // ============= AUTH =============
  ipcMain.handle('auth:login', (event, { username, password }) => {
    try {
      const user = db.prepare("SELECT id, username, full_name, role FROM users WHERE username = ? AND password = ? AND is_active = 1").get(username, password)
      if (user) {
        return { success: true, user }
      }
      return { success: false, error: 'Invalid username or password' }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('auth:getUsers', () => {
    try {
      return db.prepare('SELECT id, username, full_name, role, is_active, created_at FROM users ORDER BY id').all()
    } catch (err) { return [] }
  })

  ipcMain.handle('auth:addUser', (event, { username, password, full_name, role }) => {
    try {
      db.prepare('INSERT INTO users (username, password, full_name, role) VALUES (?, ?, ?, ?)').run(username, password, full_name, role || 'cashier')
      return { success: true }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('auth:deleteUser', (event, userId) => {
    try {
      db.prepare('DELETE FROM users WHERE id = ?').run(userId)
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('auth:resetPassword', (event, { userId, newPassword }) => {
    try {
      db.prepare('UPDATE users SET password = ? WHERE id = ?').run(newPassword, userId)
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  // ============= MENU =============
  ipcMain.handle('menu:getAll', () => {
    try {
      const items = db.prepare(`
        SELECT mi.*, c.name as category_name
        FROM menu_items mi
        JOIN categories c ON c.id = mi.category_id
        WHERE mi.is_active = 1
        ORDER BY c.sort_order, mi.sort_order
      `).all()
      const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order').all()
      return { items, categories }
    } catch (err) { return { items: [], categories: [] } }
  })

  ipcMain.handle('menu:getCategories', () => {
    try {
      return db.prepare('SELECT * FROM categories ORDER BY sort_order').all()
    } catch (err) { return [] }
  })

  ipcMain.handle('menu:addCategory', (event, cat) => {
    try {
      const result = db.prepare('INSERT INTO categories (name, name_urdu, sort_order) VALUES (?, ?, ?)').run(cat.name, cat.name_urdu || null, cat.sort_order || 0)
      return { success: true, id: result.lastInsertRowid }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('menu:updateCategory', (event, cat) => {
    try {
      db.prepare('UPDATE categories SET name = ?, name_urdu = ? WHERE id = ?').run(cat.name, cat.name_urdu || null, cat.id)
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('menu:deleteCategory', (event, catId) => {
    try {
      db.prepare('DELETE FROM categories WHERE id = ?').run(catId)
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('menu:addItem', (event, item) => {
    try {
      const result = db.prepare('INSERT INTO menu_items (category_id, name, name_urdu, price, prep_time, sort_order, is_available, special_instructions) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
        item.category_id, item.name, item.name_urdu || null, item.price,
        item.prep_time || 5, item.sort_order || 0, item.is_available !== false ? 1 : 0,
        item.special_instructions || null
      )
      return { success: true, id: result.lastInsertRowid }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('menu:updateItem', (event, item) => {
    try {
      db.prepare('UPDATE menu_items SET name = ?, name_urdu = ?, price = ?, prep_time = ?, is_available = ?, special_instructions = ? WHERE id = ?').run(
        item.name, item.name_urdu || null, item.price, item.prep_time || 5,
        item.is_available !== false ? 1 : 0, item.special_instructions || null, item.id
      )
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('menu:deleteItem', (event, itemId) => {
    try {
      db.prepare('UPDATE menu_items SET is_active = 0 WHERE id = ?').run(itemId)
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('menu:getAllItems', () => {
    try {
      return db.prepare(`
        SELECT mi.*, c.name as category_name
        FROM menu_items mi
        JOIN categories c ON c.id = mi.category_id
        ORDER BY c.sort_order, mi.sort_order
      `).all()
    } catch (err) { return [] }
  })

  // ============= TABLES =============
  ipcMain.handle('tables:getAll', () => {
    try {
      return db.prepare('SELECT * FROM tables ORDER BY table_number').all()
    } catch (err) { return [] }
  })

  ipcMain.handle('tables:add', (event, table) => {
    try {
      const result = db.prepare('INSERT INTO tables (table_number, capacity, location, status) VALUES (?, ?, ?, ?)').run(
        table.table_number, table.capacity || 4, table.location || 'Indoor', table.status || 'empty'
      )
      return { success: true, id: result.lastInsertRowid }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('tables:update', (event, table) => {
    try {
      db.prepare('UPDATE tables SET table_number = ?, capacity = ?, location = ?, status = ? WHERE id = ?').run(
        table.table_number, table.capacity, table.location, table.status, table.id
      )
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('tables:updateStatus', (event, { id, status }) => {
    try {
      db.prepare('UPDATE tables SET status = ? WHERE id = ?').run(status, id)
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('tables:delete', (event, tableId) => {
    try {
      db.prepare('DELETE FROM tables WHERE id = ?').run(tableId)
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  // ============= ORDERS =============
  ipcMain.handle('order:create', (event, orderData) => {
    try {
      const { order_type, table_id, customer_name, customer_phone, delivery_address, rider_id, items, payment_method, subtotal, tax, discount, total, notes } = orderData

      const now = new Date()
      const dateStr = now.toISOString().slice(0, 10)
      const nowStr = now.toISOString().replace('T', ' ').slice(0, 19)

      const existingOrders = db.prepare("SELECT COUNT(*) as cnt FROM orders WHERE date(created_at) = date('now','localtime')").get()
      const cnt = (existingOrders && existingOrders.cnt) ? existingOrders.cnt : 0
      const tokenNumber = cnt + 1
      const orderNumber = `ORD-${dateStr.replace(/-/g, '')}-${String(tokenNumber).padStart(3, '0')}`

      const result = db.prepare(`INSERT INTO orders (order_number, token_number, order_type, table_id, customer_name, customer_phone, delivery_address, rider_id, subtotal, tax, discount, total, payment_method, payment_status, order_status, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid', 'pending', ?, ?)`).run(
        orderNumber, tokenNumber, order_type, table_id || null,
        customer_name || null, customer_phone || null, delivery_address || null, rider_id || null,
        subtotal, tax || 0, discount || 0, total, payment_method || 'cash', notes || null, nowStr
      )
      const orderId = result.lastInsertRowid

      for (const item of (items || [])) {
        db.prepare(`INSERT INTO order_items (order_id, menu_item_id, quantity, price, total, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
          orderId, item.menu_item_id, item.quantity, item.price, item.total, item.notes || null, nowStr
        )
      }

      if (table_id && order_type === 'dine-in') {
        db.prepare('UPDATE tables SET status = ? WHERE id = ?').run('occupied', table_id)
      }

      if (order_type === 'delivery' && rider_id) {
        try {
          db.prepare('UPDATE orders SET rider_id = ?, order_status = ? WHERE id = ?').run(rider_id, 'preparing', orderId)
          db.prepare('INSERT INTO delivery_tracking (order_id, rider_id, status) VALUES (?, ?, ?)').run(orderId, rider_id, 'assigned')
        } catch (e) { console.error('Delivery tracking error:', e.message) }
      }

      return { orderId, orderNumber, tokenNumber }
    } catch (err) {
      console.error('ORDER ERROR:', err.message)
      return { orderId: 0, orderNumber: 'ERR', tokenNumber: 0, error: err.message }
    }
  })

  ipcMain.handle('order:getToday', () => {
    try {
      return db.prepare(`
        SELECT o.*, t.table_number, r.name as rider_name
        FROM orders o
        LEFT JOIN tables t ON t.id = o.table_id
        LEFT JOIN riders r ON r.id = o.rider_id
        WHERE date(o.created_at) = date('now','localtime')
        ORDER BY o.created_at DESC
      `).all()
    } catch (err) { return [] }
  })

  ipcMain.handle('order:getByStatus', (event, status) => {
    try {
      return db.prepare(`
        SELECT o.*, t.table_number, r.name as rider_name
        FROM orders o
        LEFT JOIN tables t ON t.id = o.table_id
        LEFT JOIN riders r ON r.id = o.rider_id
        WHERE date(o.created_at) = date('now','localtime')
        AND o.order_status = ?
        ORDER BY o.created_at DESC
      `).all(status)
    } catch (err) { return [] }
  })

  ipcMain.handle('order:updateStatus', (event, { orderId, status }) => {
    try {
      db.prepare('UPDATE orders SET order_status = ? WHERE id = ?').run(status, orderId)
      if (status === 'completed') {
        const order = db.prepare('SELECT table_id FROM orders WHERE id = ?').get(orderId)
        if (order && order.table_id) {
          db.prepare('UPDATE tables SET status = ? WHERE id = ?').run('empty', order.table_id)
        }
      }
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('order:getItems', (event, orderId) => {
    try {
      return db.prepare(`
        SELECT oi.*, mi.name as item_name
        FROM order_items oi
        JOIN menu_items mi ON mi.id = oi.menu_item_id
        WHERE oi.order_id = ?
      `).all(orderId)
    } catch (err) { return [] }
  })

  ipcMain.handle('order:getLatestToken', () => {
    try {
      const row = db.prepare(`
        SELECT token_number FROM orders
        WHERE date(created_at) = date('now','localtime')
        ORDER BY created_at DESC LIMIT 1
      `).get()
      return row ? row.token_number : 0
    } catch (err) { return 0 }
  })

  ipcMain.handle('order:getRunningByTable', (event, tableId) => {
    try {
      return db.prepare(`
        SELECT o.*, t.table_number
        FROM orders o
        LEFT JOIN tables t ON t.id = o.table_id
        WHERE o.table_id = ? AND o.order_status IN ('pending', 'preparing')
        ORDER BY o.created_at DESC LIMIT 1
      `).get(tableId)
    } catch (err) { return null }
  })

  ipcMain.handle('order:addItem', (event, { orderId, item }) => {
    try {
      const now = new Date().toISOString().replace('T', ' ').slice(0, 19)
      db.prepare(`INSERT INTO order_items (order_id, menu_item_id, quantity, price, total, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
        orderId, item.menu_item_id, item.quantity, item.price, item.total, item.notes || null, now
      )
      db.prepare('UPDATE orders SET subtotal = subtotal + ?, total = total + ? WHERE id = ?').run(item.total, item.total, orderId)
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('order:removeItem', (event, { orderItemId, orderId, itemTotal }) => {
    try {
      db.prepare('DELETE FROM order_items WHERE id = ?').run(orderItemId)
      db.prepare('UPDATE orders SET subtotal = subtotal - ?, total = total - ? WHERE id = ?').run(itemTotal, itemTotal, orderId)
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('order:closeTable', (event, { orderId, tableId }) => {
    try {
      db.prepare('UPDATE orders SET order_status = ? WHERE id = ?').run('completed', orderId)
      if (tableId) {
        db.prepare('UPDATE tables SET status = ? WHERE id = ?').run('empty', tableId)
      }
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  // ============= STAFF =============
  ipcMain.handle('staff:getAll', () => {
    try {
      return db.prepare('SELECT * FROM staff WHERE is_active = 1 ORDER BY name').all()
    } catch (err) { return [] }
  })

  ipcMain.handle('staff:add', (event, staff) => {
    try {
      const result = db.prepare('INSERT INTO staff (name, role, shift_timing, daily_wage, phone, is_active) VALUES (?, ?, ?, ?, ?, 1)').run(
        staff.name, staff.role, staff.shift_timing || '', staff.daily_wage || 0, staff.phone || null
      )
      return { success: true, id: result.lastInsertRowid }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('staff:update', (event, staff) => {
    try {
      db.prepare('UPDATE staff SET name = ?, role = ?, shift_timing = ?, daily_wage = ?, phone = ? WHERE id = ?').run(
        staff.name, staff.role, staff.shift_timing || '', staff.daily_wage || 0, staff.phone || null, staff.id
      )
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('staff:delete', (event, staffId) => {
    try {
      db.prepare('UPDATE staff SET is_active = 0 WHERE id = ?').run(staffId)
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  // ============= RIDERS / DELIVERY =============
  ipcMain.handle('rider:getAll', () => {
    try {
      return db.prepare('SELECT * FROM riders WHERE is_active = 1').all()
    } catch (err) { return [] }
  })

  ipcMain.handle('rider:add', (event, rider) => {
    try {
      const result = db.prepare('INSERT INTO riders (name, phone, vehicle) VALUES (?, ?, ?)').run(rider.name, rider.phone, rider.vehicle)
      return { success: true, id: result.lastInsertRowid }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('delivery:assign', (event, { order_id, rider_id }) => {
    try {
      db.prepare('UPDATE orders SET rider_id = ?, order_status = ? WHERE id = ?').run(rider_id, 'preparing', order_id)
      db.prepare('INSERT INTO delivery_tracking (order_id, rider_id, status) VALUES (?, ?, ?)').run(order_id, rider_id, 'assigned')
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('delivery:updateStatus', (event, { deliveryId, status, cash_collected }) => {
    try {
      const delivered_at = status === 'delivered' ? new Date().toISOString() : null
      const cashVal = cash_collected !== undefined ? cash_collected : null
      db.prepare('UPDATE delivery_tracking SET status = ?, cash_collected = COALESCE(?, cash_collected), delivered_at = COALESCE(?, delivered_at) WHERE id = ?')
        .run(status, cashVal, delivered_at, deliveryId)
      return { success: true }
    } catch (err) { return { success: false, error: err.message } }
  })

  ipcMain.handle('delivery:getToday', () => {
    try {
      return db.prepare(`
        SELECT dt.*, o.order_number, o.customer_name, o.customer_phone, o.delivery_address, o.total, r.name as rider_name
        FROM delivery_tracking dt
        JOIN orders o ON o.id = dt.order_id
        JOIN riders r ON r.id = dt.rider_id
        WHERE date(dt.created_at) = date('now','localtime')
        ORDER BY dt.created_at DESC
      `).all()
    } catch (err) { return [] }
  })

  // ============= DASHBOARD =============
  ipcMain.handle('dashboard:getSummary', () => {
    try {
      const today = db.prepare(`
        SELECT
          COUNT(*) as total_orders,
          COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN total ELSE 0 END), 0) as total_sales,
          COALESCE(SUM(CASE WHEN payment_method = 'cash' THEN total ELSE 0 END), 0) as total_cash,
          COALESCE(SUM(CASE WHEN payment_method IN ('jazzcash','easypaisa') THEN total ELSE 0 END), 0) as total_digital,
          COALESCE(SUM(CASE WHEN payment_method = 'card' THEN total ELSE 0 END), 0) as total_card,
          COALESCE(AVG(total), 0) as avg_order_value
        FROM orders WHERE date(created_at) = date('now','localtime')
      `).get()

      const pendingOrders = db.prepare("SELECT COUNT(*) as cnt FROM orders WHERE date(created_at) = date('now','localtime') AND order_status IN ('pending','preparing')").get()
      const occupiedTables = db.prepare("SELECT COUNT(*) as cnt FROM tables WHERE status = 'occupied'").get()

      return { today, pendingOrders, occupiedTables }
    } catch (err) { return { today: {}, pendingOrders: { cnt: 0 }, occupiedTables: { cnt: 0 } } }
  })

  // ============= REPORTS =============
  ipcMain.handle('reports:daily', (event, date) => {
    try {
      const d = date || new Date().toISOString().slice(0, 10)
      const orders = db.prepare(`
        SELECT o.*, t.table_number FROM orders o
        LEFT JOIN tables t ON t.id = o.table_id
        WHERE date(o.created_at) = ? AND payment_status = 'paid'
      `).all(d)
      const summary = db.prepare(`
        SELECT
          COUNT(*) as total_orders,
          COALESCE(SUM(total), 0) as total_sales,
          COALESCE(SUM(CASE WHEN payment_method = 'cash' THEN total ELSE 0 END), 0) as total_cash,
          COALESCE(SUM(CASE WHEN payment_method = 'jazzcash' THEN total ELSE 0 END), 0) as total_jazzcash,
          COALESCE(SUM(CASE WHEN payment_method = 'easypaisa' THEN total ELSE 0 END), 0) as total_easypaisa,
          COALESCE(SUM(CASE WHEN payment_method = 'card' THEN total ELSE 0 END), 0) as total_card,
          COALESCE(SUM(discount), 0) as total_discounts,
          COALESCE(SUM(CASE WHEN order_type='dine-in' THEN total ELSE 0 END), 0) as dinein_sales,
          COALESCE(SUM(CASE WHEN order_type='takeaway' THEN total ELSE 0 END), 0) as takeaway_sales,
          COALESCE(SUM(CASE WHEN order_type='delivery' THEN total ELSE 0 END), 0) as delivery_sales
        FROM orders WHERE date(created_at) = ? AND payment_status = 'paid'
      `).get(d)
      const itemSales = db.prepare(`
        SELECT mi.name, SUM(oi.quantity) as qty, SUM(oi.total) as revenue
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        JOIN menu_items mi ON mi.id = oi.menu_item_id
        WHERE date(o.created_at) = ? AND o.payment_status = 'paid'
        GROUP BY oi.menu_item_id ORDER BY revenue DESC
      `).all(d)
      return { orders, summary, itemSales, date: d }
    } catch (err) { return { orders: [], summary: {}, itemSales: [], date: date || new Date().toISOString().slice(0, 10) } }
  })

  ipcMain.handle('reports:dateRange', (event, { from, to }) => {
    try {
      return db.prepare(`
        SELECT date(created_at) as date, COUNT(*) as orders, SUM(total) as sales
        FROM orders WHERE date(created_at) >= ? AND date(created_at) <= ? AND payment_status = 'paid'
        GROUP BY date(created_at) ORDER BY date
      `).all(from, to)
    } catch (err) { return [] }
  })

  ipcMain.handle('reports:staffPerformance', () => {
    try {
      return db.prepare(`
        SELECT s.name, s.role,
          COUNT(o.id) as orders_served,
          COALESCE(SUM(o.total), 0) as total_sales
        FROM staff s
        LEFT JOIN orders o ON o.waiter_id = s.id AND date(o.created_at) = date('now','localtime')
        WHERE s.is_active = 1
        GROUP BY s.id ORDER BY total_sales DESC
      `).all()
    } catch (err) { return [] }
  })

  ipcMain.handle('reports:tableUtilization', () => {
    try {
      return db.prepare(`
        SELECT t.table_number, t.capacity, t.location,
          COUNT(o.id) as total_orders,
          COALESCE(SUM(o.total), 0) as total_revenue
        FROM tables t
        LEFT JOIN orders o ON o.table_id = t.id AND date(o.created_at) = date('now','localtime')
        GROUP BY t.id ORDER BY t.table_number
      `).all()
    } catch (err) { return [] }
  })

  // ============= SETTINGS =============
  ipcMain.handle('settings:getAll', () => {
    try {
      const rows = db.prepare('SELECT * FROM settings').all()
      const settings = {}
      for (const row of rows) settings[row.key] = row.value
      return settings
    } catch (err) { return {} }
  })

  ipcMain.handle('settings:set', (event, { key, value }) => {
    try {
      db.prepare('DELETE FROM settings WHERE key = ?').run(key)
      const now = new Date().toISOString().replace('T', ' ').slice(0, 19)
      db.prepare('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)').run(key, value, now)
      return { success: true }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })
}
