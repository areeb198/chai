const http = require('http')
const os = require('os')

let server = null
let getDbRef = null

function getLocalIP() {
  const interfaces = os.networkInterfaces()
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address
      }
    }
  }
  return '127.0.0.1'
}

function getDashboardHTML() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">
<title>Chai Dhaba - Live Dashboard</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#0f172a;color:#e2e8f0;min-height:100vh;padding:0}
.header{background:linear-gradient(135deg,#f59e0b,#d97706);padding:20px;text-align:center;position:sticky;top:0;z-index:10;box-shadow:0 4px 20px rgba(0,0,0,0.3)}
.header h1{font-size:22px;font-weight:700;color:#fff;letter-spacing:1px}
.header .sub{font-size:12px;color:rgba(255,255,255,0.8);margin-top:2px}
.status-bar{display:flex;justify-content:center;gap:6px;margin-top:10px}
.status-dot{width:8px;height:8px;border-radius:50%;background:#22c55e;animation:pulse 2s infinite}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}
.container{padding:16px;max-width:600px;margin:0 auto}
.card{background:#1e293b;border-radius:16px;padding:20px;margin-bottom:12px;border:1px solid #334155}
.card-title{font-size:12px;text-transform:uppercase;letter-spacing:1.5px;color:#94a3b8;margin-bottom:12px;font-weight:600}
.stat-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.stat-box{background:#0f172a;border-radius:12px;padding:16px;text-align:center;border:1px solid #1e293b}
.stat-box .value{font-size:28px;font-weight:800;margin:4px 0}
.stat-box .label{font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.5px}
.stat-box.green .value{color:#22c55e}
.stat-box.blue .value{color:#3b82f6}
.stat-box.orange .value{color:#f59e0b}
.stat-box.red .value{color:#ef4444}
.stat-box.purple .value{color:#a855f7}
.order-item{display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid #334155}
.order-item:last-child{border:none}
.order-item .token{font-size:20px;font-weight:800;color:#f59e0b}
.order-item .info{flex:1;margin:0 12px}
.order-item .name{font-size:14px;font-weight:500}
.order-item .time{font-size:11px;color:#64748b}
.order-item .amount{font-size:16px;font-weight:700;color:#22c55e}
.order-list{max-height:200px;overflow-y:auto}
.refresh-info{text-align:center;padding:12px;font-size:11px;color:#475569}
</style>
</head>
<body>
<div class="header">
  <h1>Chai Dhaba</h1>
  <div class="sub">Live Dashboard</div>
  <div class="status-bar"><div class="status-dot"></div><span style="color:rgba(255,255,255,0.8);font-size:11px">Live - Auto refreshes every 15s</span></div>
</div>
<div class="container">
  <div class="card">
    <div class="card-title">Today's Overview</div>
    <div class="stat-grid">
      <div class="stat-box green"><div class="label">Sales</div><div class="value" id="sales">Rs. 0</div></div>
      <div class="stat-box blue"><div class="label">Orders</div><div class="value" id="orders">0</div></div>
      <div class="stat-box orange"><div class="label">Tables</div><div class="value" id="tables">0</div></div>
      <div class="stat-box purple"><div class="label">Cash</div><div class="value" id="cash">Rs. 0</div></div>
      <div class="stat-box red"><div class="label">Pending</div><div class="value" id="pending">0</div></div>
    </div>
  </div>
  <div class="card">
    <div class="card-title">Recent Orders</div>
    <div class="order-list" id="recentOrders"><div style="text-align:center;color:#64748b;padding:20px">Loading...</div></div>
  </div>
  <div class="refresh-info">Last updated: <span id="lastUpdate">--</span></div>
</div>
<script>
function formatMoney(n){return 'Rs. '+Number(n||0).toLocaleString()}
async function fetchData(){
  try{
    const res=await fetch('/api/dashboard');const d=await res.json();
    document.getElementById('sales').textContent=formatMoney(d.today?.total_sales);
    document.getElementById('orders').textContent=d.today?.total_orders||0;
    document.getElementById('tables').textContent=d.occupiedTables||0;
    document.getElementById('cash').textContent=formatMoney(d.today?.total_cash);
    document.getElementById('pending').textContent=d.pendingOrders||0;
    const orders=(d.recentOrders||[]).slice(0,10);
    const html=orders.map(o=>'<div class="order-item"><div class="token">#'+(o.token_number||'--')+'</div><div class="info"><div class="name">'+o.order_type+'</div><div class="time">'+new Date(o.created_at).toLocaleTimeString()+'</div></div><div class="amount">'+formatMoney(o.total)+'</div></div>').join('');
    document.getElementById('recentOrders').innerHTML=html||'<div style="text-align:center;color:#64748b;padding:20px">No orders yet</div>';
    document.getElementById('lastUpdate').textContent=new Date().toLocaleTimeString();
  }catch(e){console.error(e)}
}
fetchData();setInterval(fetchData,15000);
</script>
</body>
</html>`
}

function startLiveServer(getDb) {
  getDbRef = getDb
  const port = 3080

  server = http.createServer((req, res) => {
    if (req.url === '/api/dashboard') {
      try {
        const db = getDbRef()
        if (!db) { res.writeHead(500); res.end(JSON.stringify({ error: 'DB not ready' })); return }

        const today = db.prepare("SELECT COUNT(*) as total_orders, COALESCE(SUM(CASE WHEN payment_status='paid' THEN total ELSE 0 END),0) as total_sales, COALESCE(SUM(CASE WHEN payment_method='cash' THEN total ELSE 0 END),0) as total_cash FROM orders WHERE date(created_at)=date('now','localtime')").get() || {}
        const pendingOrders = db.prepare("SELECT COUNT(*) as cnt FROM orders WHERE date(created_at)=date('now','localtime') AND order_status IN ('pending','preparing')").get()
        const occupiedTables = db.prepare("SELECT COUNT(*) as cnt FROM tables WHERE status='occupied'").get()
        const recentOrders = db.prepare("SELECT * FROM orders WHERE date(created_at)=date('now','localtime') ORDER BY created_at DESC LIMIT 10").all()

        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' })
        res.end(JSON.stringify({
          today,
          pendingOrders: pendingOrders?.cnt || 0,
          occupiedTables: occupiedTables?.cnt || 0,
          recentOrders,
        }))
      } catch (err) {
        res.writeHead(500)
        res.end(JSON.stringify({ error: err.message }))
      }
    } else {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(getDashboardHTML())
    }
  })

  server.listen(port, '0.0.0.0', () => {
    const ip = getLocalIP()
    console.log(`\n========================================`)
    console.log(`  Live Dashboard: http://${ip}:${port}`)
    console.log(`========================================\n`)
  })

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`Port ${port} busy, trying ${port + 1}...`)
      server.listen(port + 1, '0.0.0.0')
    }
  })
}

function stopLiveServer() {
  if (server) { server.close(); server = null }
}

module.exports = { startLiveServer, stopLiveServer, getLocalIP }
