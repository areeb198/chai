import React, { useState, useEffect } from 'react'

export default function Reports() {
  const [report, setReport] = useState(null)
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [staffPerformance, setStaffPerformance] = useState([])
  const [tableUtilization, setTableUtilization] = useState([])
  const [activeTab, setActiveTab] = useState('daily')

  const loadReport = () => {
    if (window.api) {
      window.api.getDailyReport(date).then(setReport).catch(() => {})
      window.api.getStaffPerformance().then(setStaffPerformance).catch(() => {})
      window.api.getTableUtilization().then(setTableUtilization).catch(() => {})
    }
  }

  useEffect(() => { loadReport() }, [date])

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Reports</h2>
        <div className="header-actions">
          <input type="date" className="form-input" value={date} onChange={e => setDate(e.target.value)} />
        </div>
      </div>

      <div className="status-tabs">
        <button className={`category-tab ${activeTab === 'daily' ? 'active' : ''}`}
          onClick={() => setActiveTab('daily')}>Daily Sales</button>
        <button className={`category-tab ${activeTab === 'items' ? 'active' : ''}`}
          onClick={() => setActiveTab('items')}>Item Sales</button>
        <button className={`category-tab ${activeTab === 'staff' ? 'active' : ''}`}
          onClick={() => setActiveTab('staff')}>Staff Performance</button>
        <button className={`category-tab ${activeTab === 'tables' ? 'active' : ''}`}
          onClick={() => setActiveTab('tables')}>Table Utilization</button>
      </div>

      {activeTab === 'daily' && report && (
        <div className="reports-grid">
          <div className="report-card">
            <h4>Sales Summary</h4>
            <div className="stat-rows">
              <div className="stat-row"><span>Total Orders</span><strong>{report.summary?.total_orders || 0}</strong></div>
              <div className="stat-row"><span>Total Sales</span><strong>Rs. {report.summary?.total_sales?.toLocaleString() || 0}</strong></div>
              <div className="stat-row"><span>Cash</span><strong>Rs. {report.summary?.total_cash?.toLocaleString() || 0}</strong></div>
              <div className="stat-row"><span>JazzCash</span><strong>Rs. {report.summary?.total_jazzcash?.toLocaleString() || 0}</strong></div>
              <div className="stat-row"><span>EasyPaisa</span><strong>Rs. {report.summary?.total_easypaisa?.toLocaleString() || 0}</strong></div>
              <div className="stat-row"><span>Card</span><strong>Rs. {report.summary?.total_card?.toLocaleString() || 0}</strong></div>
              <div className="stat-row"><span>Discounts</span><strong>Rs. {report.summary?.total_discounts?.toLocaleString() || 0}</strong></div>
            </div>
          </div>

          <div className="report-card">
            <h4>Order Type Breakdown</h4>
            <div className="stat-rows">
              <div className="stat-row"><span>Dine-In</span><strong>Rs. {report.summary?.dinein_sales?.toLocaleString() || 0}</strong></div>
              <div className="stat-row"><span>Takeaway</span><strong>Rs. {report.summary?.takeaway_sales?.toLocaleString() || 0}</strong></div>
              <div className="stat-row"><span>Delivery</span><strong>Rs. {report.summary?.delivery_sales?.toLocaleString() || 0}</strong></div>
            </div>
          </div>

          <div className="report-card full-width">
            <h4>Orders</h4>
            <table className="table-container">
              <thead>
                <tr>
                  <th>Token</th>
                  <th>Type</th>
                  <th>Table</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {(report.orders || []).map(o => (
                  <tr key={o.id}>
                    <td>#{o.token_number}</td>
                    <td>{o.order_type}</td>
                    <td>{o.table_number || '-'}</td>
                    <td><strong>Rs. {o.total}</strong></td>
                    <td>{o.payment_method}</td>
                    <td>{new Date(o.created_at).toLocaleTimeString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'items' && report && (
        <div className="report-card">
          <h4>Item Sales - {date}</h4>
          <table className="table-container">
            <thead>
              <tr>
                <th>Item</th>
                <th>Qty Sold</th>
                <th>Revenue</th>
              </tr>
            </thead>
            <tbody>
              {(report.itemSales || []).map((item, i) => (
                <tr key={i}>
                  <td>{item.name}</td>
                  <td>{item.qty}</td>
                  <td><strong>Rs. {item.revenue?.toLocaleString()}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'staff' && (
        <div className="report-card">
          <h4>Staff Performance - Today</h4>
          <table className="table-container">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Orders Served</th>
                <th>Total Sales</th>
              </tr>
            </thead>
            <tbody>
              {staffPerformance.map((s, i) => (
                <tr key={i}>
                  <td>{s.name}</td>
                  <td>{s.role}</td>
                  <td>{s.orders_served}</td>
                  <td><strong>Rs. {s.total_sales?.toLocaleString()}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'tables' && (
        <div className="report-card">
          <h4>Table Utilization - Today</h4>
          <table className="table-container">
            <thead>
              <tr>
                <th>Table</th>
                <th>Capacity</th>
                <th>Location</th>
                <th>Orders</th>
                <th>Revenue</th>
              </tr>
            </thead>
            <tbody>
              {tableUtilization.map((t, i) => (
                <tr key={i}>
                  <td>{t.table_number}</td>
                  <td>{t.capacity}</td>
                  <td>{t.location}</td>
                  <td>{t.total_orders}</td>
                  <td><strong>Rs. {t.total_revenue?.toLocaleString()}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
