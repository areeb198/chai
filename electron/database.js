const initSqlJs = require('sql.js')
const fs = require('fs')
const path = require('path')
const { app } = require('electron')

let sqlDb = null
let dbPath = null
let compatDbInstance = null

function getDatabasePath() {
  const userDataPath = app.getPath('userData')
  return path.join(userDataPath, 'chai_dhaba.db')
}

function saveDb() {
  if (sqlDb && dbPath) {
    try {
      const data = sqlDb.export()
      const buffer = Buffer.from(data)
      fs.writeFileSync(dbPath, buffer)
    } catch (e) {
      console.error('Database save error:', e.message)
    }
  }
}

function makeCompatDb(database) {
  const compatDb = { _db: database }

  compatDb.exec = function (sql) {
    database.run(sql)
    saveDb()
  }

  compatDb.prepare = function (sql) {
    return new PreparedStatement(database, sql)
  }

  compatDb.pragma = function (prag) {
    try { database.run('PRAGMA ' + prag) } catch (e) {}
  }

  compatDb.close = function () {
    saveDb()
  }

  compatDb.transaction = function (fn) {
    return function (...args) {
      database.run('BEGIN TRANSACTION')
      try {
        const result = fn(...args)
        database.run('COMMIT')
        saveDb()
        return result
      } catch (err) {
        database.run('ROLLBACK')
        throw err
      }
    }
  }

  return compatDb
}

class PreparedStatement {
  constructor(database, sql) {
    this._db = database
    this._sql = sql
  }

  _execute(sql, params) {
    if (params && Array.isArray(params) && params.length > 0) {
      this._db.run(sql, params)
    } else {
      this._db.run(sql)
    }
  }

  run(...params) {
    let p = null
    if (params.length === 1 && typeof params[0] === 'object' && !Array.isArray(params[0])) {
      const vals = []
      for (const v of Object.values(params[0])) {
        vals.push(v === undefined ? null : v)
      }
      p = vals
    } else if (params.length > 0) {
      p = params.map(v => v === undefined ? null : v)
    }
    this._execute(this._sql, p)
    const changes = this._db.getRowsModified()
    let lastInsertRowid = 0
    try {
      const res = this._db.exec('SELECT last_insert_rowid() as id')
      if (res.length > 0 && res[0].values.length > 0) {
        lastInsertRowid = res[0].values[0][0]
      }
    } catch (e) {}
    saveDb()
    return { changes, lastInsertRowid }
  }

  get(...params) {
    const stmt = this._db.prepare(this._sql)
    if (params.length === 1 && typeof params[0] === 'object' && !Array.isArray(params[0])) {
      const vals = Object.values(params[0]).map(v => v === undefined ? null : v)
      stmt.bind(vals)
    } else if (params.length > 0) {
      stmt.bind(params.map(v => v === undefined ? null : v))
    } else {
      stmt.bind()
    }

    if (stmt.step()) {
      const row = stmt.getAsObject()
      stmt.free()
      return row
    }
    stmt.free()
    return undefined
  }

  all(...params) {
    const stmt = this._db.prepare(this._sql)
    if (params.length === 1 && typeof params[0] === 'object' && !Array.isArray(params[0])) {
      const vals = Object.values(params[0]).map(v => v === undefined ? null : v)
      stmt.bind(vals)
    } else if (params.length > 0) {
      stmt.bind(params.map(v => v === undefined ? null : v))
    } else {
      stmt.bind()
    }

    const rows = []
    while (stmt.step()) {
      rows.push(stmt.getAsObject())
    }
    stmt.free()
    return rows
  }

  pluck() {
    return this
  }
}

async function initDatabase() {
  const SQL = await initSqlJs()
  dbPath = getDatabasePath()

  const dir = path.dirname(dbPath)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })

  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath)
    sqlDb = new SQL.Database(fileBuffer)
  } else {
    sqlDb = new SQL.Database()
  }

  sqlDb.run('PRAGMA journal_mode = WAL')
  sqlDb.run('PRAGMA foreign_keys = ON')

  const db = makeCompatDb(sqlDb)
  compatDbInstance = db
  createTables(db)
  seedDefaultData(db)
  seedUsers(db)
  saveDb()
  return db
}

function createTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      name_urdu TEXT,
      sort_order INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      name_urdu TEXT,
      price REAL NOT NULL,
      prep_time INTEGER DEFAULT 5,
      sort_order INTEGER DEFAULT 0,
      is_available INTEGER DEFAULT 1,
      is_active INTEGER DEFAULT 1,
      special_instructions TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );

    CREATE TABLE IF NOT EXISTS tables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_number TEXT NOT NULL UNIQUE,
      capacity INTEGER NOT NULL DEFAULT 4,
      location TEXT DEFAULT 'Indoor',
      status TEXT DEFAULT 'empty',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL,
      token_number INTEGER,
      order_type TEXT NOT NULL,
      table_id INTEGER,
      customer_name TEXT,
      customer_phone TEXT,
      delivery_address TEXT,
      rider_id INTEGER,
      waiter_id INTEGER,
      subtotal REAL NOT NULL DEFAULT 0,
      tax REAL NOT NULL DEFAULT 0,
      discount REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      payment_method TEXT,
      payment_status TEXT DEFAULT 'pending',
      order_status TEXT DEFAULT 'pending',
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (table_id) REFERENCES tables(id),
      FOREIGN KEY (rider_id) REFERENCES riders(id),
      FOREIGN KEY (waiter_id) REFERENCES staff(id)
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      menu_item_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      price REAL NOT NULL,
      total REAL NOT NULL,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (order_id) REFERENCES orders(id),
      FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
    );

    CREATE TABLE IF NOT EXISTS staff (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'waiter',
      shift_timing TEXT,
      daily_wage REAL DEFAULT 0,
      phone TEXT,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS riders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      vehicle TEXT,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS delivery_tracking (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      rider_id INTEGER NOT NULL,
      status TEXT DEFAULT 'assigned',
      cash_collected REAL DEFAULT 0,
      delivered_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (order_id) REFERENCES orders(id),
      FOREIGN KEY (rider_id) REFERENCES riders(id)
    );

    CREATE TABLE IF NOT EXISTS daily_summary (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL UNIQUE,
      total_sales REAL DEFAULT 0,
      total_orders INTEGER DEFAULT 0,
      total_cash REAL DEFAULT 0,
      total_digital REAL DEFAULT 0,
      total_discounts REAL DEFAULT 0,
      opening_cash REAL DEFAULT 0,
      closing_cash REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'cashier',
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `)
}

function seedDefaultData(db) {
  const catCount = db.prepare('SELECT COUNT(*) as cnt FROM categories').get()
  if (catCount && catCount.cnt > 0) return

  const insertCat = db.prepare('INSERT INTO categories (name, name_urdu, sort_order) VALUES (?, ?, ?)')
  const categories = [
    ['Chai', 'چائے', 1],
    ['Snacks', 'سینکس', 2],
    ['Breakfast', 'ناشتہ', 3],
    ['Lunch', 'دوپہر کا کھانا', 4],
    ['Dinner', 'رات کا کھانا', 5],
    ['Drinks', 'مشروبات', 6],
    ['Desserts', 'میٹھے', 7],
  ]
  for (const [name, urdu, sort] of categories) insertCat.run(name, urdu, sort)

  const insertItem = db.prepare('INSERT INTO menu_items (category_id, name, name_urdu, price, prep_time, sort_order, is_available) VALUES (?, ?, ?, ?, ?, ?, ?)')
  const items = [
    // Chai
    [1, 'Regular Chai', 'ریگولر چائے', 30, 3, 1, 1],
    [1, 'Kehwa', 'کھوا', 40, 5, 2, 1],
    [1, 'Doodh Patti', 'دودھ پتی چائے', 50, 4, 3, 1],
    [1, 'Green Tea', 'گرین ٹی', 40, 3, 4, 1],
    [1, 'Special Chai', 'اسپیشل چائے', 60, 5, 5, 1],
    [1, 'Adrak Chai', 'ادرک چائے', 45, 4, 6, 1],
    [1, 'Elaichi Chai', 'الائچی چائے', 50, 4, 7, 1],
    [1, 'Kashmiri Chai', 'کشمیری چائے', 80, 6, 8, 1],
    // Snacks
    [2, 'Samosa', 'سموسہ', 30, 5, 1, 1],
    [2, 'Pakora', 'پکوڑے', 40, 8, 2, 1],
    [2, 'Bun Kabab', 'بن کباب', 60, 6, 3, 1],
    [2, 'Paratha', 'پراٹھا', 50, 5, 4, 1],
    [2, 'Naan', 'نان', 30, 3, 5, 1],
    [2, 'Bread Naan', 'بریڈ نان', 35, 3, 6, 1],
    [2, 'Aloo Tikki', 'آلو ٹکی', 40, 5, 7, 1],
    [2, 'Chana Chaat', 'چنا چاٹ', 50, 4, 8, 1],
    // Breakfast
    [3, 'Halwa Puri', 'حلوہ پوری', 80, 10, 1, 1],
    [3, 'Naan Chanay', 'نان چنے', 90, 8, 2, 1],
    [3, 'Anday (2 pcs)', 'انڈے', 50, 5, 3, 1],
    [3, 'Omelette', 'آملیٹ', 60, 5, 4, 1],
    [3, 'Paratha Chanay', 'پراٹھا چنے', 100, 10, 5, 1],
    // Lunch
    [4, 'Biryani', 'بریانی', 200, 15, 1, 1],
    [4, 'Karahi', 'کڑاہی', 350, 20, 2, 1],
    [4, 'Dal', 'دال', 150, 10, 3, 1],
    [4, 'Rice', 'چاول', 100, 8, 4, 1],
    [4, 'Daal Chawal', 'دال چاول', 180, 10, 5, 1],
    [4, 'Pulse', 'پلس', 120, 8, 6, 1],
    // Dinner
    [5, 'BBQ (6 pcs)', 'بی بی کیو', 450, 20, 1, 1],
    [5, 'Tikka', 'تکہ', 400, 18, 2, 1],
    [5, 'Kebab', 'کباب', 350, 15, 3, 1],
    [5, 'Seekh Kebab', 'سیخ کباب', 400, 18, 4, 1],
    [5, 'Reshmi Kebab', 'ریشمی کباب', 450, 20, 5, 1],
    // Drinks
    [6, 'Cold Drink', 'کولڈ ڈرنک', 40, 1, 1, 1],
    [6, 'Water Bottle', 'واٹر بوتل', 30, 1, 2, 1],
    [6, 'Lassi (Sweet)', 'میٹھی لسی', 60, 3, 3, 1],
    [6, 'Lassi (Salt)', 'نمکین لسی', 60, 3, 4, 1],
    [6, 'Cold Coffee', 'کولڈ کافی', 80, 5, 5, 1],
    [6, 'Mango Shake', 'مینگو شیک', 80, 5, 6, 1],
    [6, 'Fresh Juice', 'فریش جوس', 70, 4, 7, 1],
    // Desserts
    [7, 'Gulab Jamun', 'گلاب جامن', 60, 2, 1, 1],
    [7, 'Kheer', 'کھیر', 80, 2, 2, 1],
    [7, 'Ice Cream', 'آئس کریم', 70, 2, 3, 1],
    [7, 'Jalebi', 'جلیبی', 50, 2, 4, 1],
    [7, 'Ras Malai', 'رس ملائی', 100, 2, 5, 1],
  ]
  for (const [catId, name, urdu, price, prep, sort, avail] of items) {
    insertItem.run(catId, name, urdu, price, prep, sort, avail)
  }

  const insertTable = db.prepare('INSERT INTO tables (table_number, capacity, location, status) VALUES (?, ?, ?, ?)')
  const tables = [
    ['T1', 2, 'Indoor', 'empty'], ['T2', 2, 'Indoor', 'empty'],
    ['T3', 4, 'Indoor', 'empty'], ['T4', 4, 'Indoor', 'empty'],
    ['T5', 6, 'Indoor', 'empty'], ['T6', 8, 'Indoor', 'empty'],
    ['O1', 4, 'Outdoor', 'empty'], ['O2', 6, 'Outdoor', 'empty'],
    ['V1', 8, 'VIP', 'empty'],
  ]
  for (const [num, cap, loc, stat] of tables) insertTable.run(num, cap, loc, stat)

  const insertStaff = db.prepare('INSERT INTO staff (name, role, shift_timing, daily_wage, phone) VALUES (?, ?, ?, ?, ?)')
  insertStaff.run('Ahmad', 'waiter', 'Morning (8AM-2PM)', 800, '0300-1234567')
  insertStaff.run('Hassan', 'waiter', 'Evening (2PM-8PM)', 800, '0301-7654321')
  insertStaff.run('Bilal', 'cashier', 'Full Day (8AM-8PM)', 1200, '0312-1112233')
  insertStaff.run('Kamran', 'cook', 'Full Day (8AM-8PM)', 1500, '0333-4445566')

  const insertRider = db.prepare('INSERT INTO riders (name, phone, vehicle) VALUES (?, ?, ?)')
  insertRider.run('Ali', '0300-1234567', 'Motorcycle')
  insertRider.run('Umer', '0301-7654321', 'Motorcycle')
  insertRider.run('Sajid', '0312-1112233', 'Bicycle')

  const insertSetting = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
  for (const [key, value] of [
    ['shop_name', 'Chai Dhaba'],
    ['shop_name_urdu', 'چائے دھابہ'],
    ['shop_phone', '0300-1234567'],
    ['shop_address', 'Main Bazaar, Lahore'],
    ['tax_rate', '0'],
    ['currency', 'PKR'],
    ['receipt_footer', 'Shukriya! Phir aayiyega!'],
  ]) {
    try { insertSetting.run(key, value) } catch(e) {}
  }

  const insertUser = db.prepare('INSERT INTO users (username, password, full_name, role) VALUES (?, ?, ?, ?)')
  try { insertUser.run('admin', 'admin123', 'Admin', 'admin') } catch(e) {}
  try { insertUser.run('cashier', 'cashier123', 'Cashier', 'cashier') } catch(e) {}
}

function seedUsers(db) {
  const results = db._db.exec("SELECT COUNT(*) as cnt FROM users")
  if (results.length > 0 && results[0].values.length > 0 && results[0].values[0][0] > 0) return
  try {
    db._db.run("INSERT INTO users (username, password, full_name, role) VALUES (?, ?, ?, ?)", ['admin', 'admin123', 'Admin', 'admin'])
  } catch(e) {}
  try {
    db._db.run("INSERT INTO users (username, password, full_name, role) VALUES (?, ?, ?, ?)", ['cashier', 'cashier123', 'Cashier', 'cashier'])
  } catch(e) {}
  try { saveDb() } catch(e) {}
}

function getDb() {
  if (compatDbInstance) return compatDbInstance
  if (sqlDb) {
    compatDbInstance = makeCompatDb(sqlDb)
    return compatDbInstance
  }
  return null
}

function closeDatabase() {
  saveDb()
  if (sqlDb) { sqlDb.close(); sqlDb = null }
  compatDbInstance = null
}

module.exports = { initDatabase, getDb, closeDatabase }
