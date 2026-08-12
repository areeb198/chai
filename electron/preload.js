const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('api', {
  // Auth
  login: (data) => ipcRenderer.invoke('auth:login', data),
  getUsers: () => ipcRenderer.invoke('auth:getUsers'),
  addUser: (data) => ipcRenderer.invoke('auth:addUser', data),
  deleteUser: (userId) => ipcRenderer.invoke('auth:deleteUser', userId),
  resetPassword: (data) => ipcRenderer.invoke('auth:resetPassword', data),

  // Menu
  getMenu: () => ipcRenderer.invoke('menu:getAll'),
  getCategories: () => ipcRenderer.invoke('menu:getCategories'),
  addCategory: (data) => ipcRenderer.invoke('menu:addCategory', data),
  updateCategory: (data) => ipcRenderer.invoke('menu:updateCategory', data),
  deleteCategory: (catId) => ipcRenderer.invoke('menu:deleteCategory', catId),
  addItem: (data) => ipcRenderer.invoke('menu:addItem', data),
  updateItem: (data) => ipcRenderer.invoke('menu:updateItem', data),
  deleteItem: (itemId) => ipcRenderer.invoke('menu:deleteItem', itemId),
  getAllMenuItems: () => ipcRenderer.invoke('menu:getAllItems'),

  // Tables
  getTables: () => ipcRenderer.invoke('tables:getAll'),
  addTable: (data) => ipcRenderer.invoke('tables:add', data),
  updateTable: (data) => ipcRenderer.invoke('tables:update', data),
  updateTableStatus: (data) => ipcRenderer.invoke('tables:updateStatus', data),
  deleteTable: (id) => ipcRenderer.invoke('tables:delete', id),

  // Orders
  createOrder: (data) => ipcRenderer.invoke('order:create', data),
  getTodayOrders: () => ipcRenderer.invoke('order:getToday'),
  getOrdersByStatus: (status) => ipcRenderer.invoke('order:getByStatus', status),
  updateOrderStatus: (data) => ipcRenderer.invoke('order:updateStatus', data),
  getOrderItems: (orderId) => ipcRenderer.invoke('order:getItems', orderId),
  getLatestToken: () => ipcRenderer.invoke('order:getLatestToken'),
  getRunningOrderByTable: (tableId) => ipcRenderer.invoke('order:getRunningByTable', tableId),
  addOrderItem: (data) => ipcRenderer.invoke('order:addItem', data),
  removeOrderItem: (data) => ipcRenderer.invoke('order:removeItem', data),
  closeTable: (data) => ipcRenderer.invoke('order:closeTable', data),

  // Staff
  getStaff: () => ipcRenderer.invoke('staff:getAll'),
  addStaff: (data) => ipcRenderer.invoke('staff:add', data),
  updateStaff: (data) => ipcRenderer.invoke('staff:update', data),
  deleteStaff: (id) => ipcRenderer.invoke('staff:delete', id),

  // Riders / Delivery
  getRiders: () => ipcRenderer.invoke('rider:getAll'),
  addRider: (data) => ipcRenderer.invoke('rider:add', data),
  assignDelivery: (data) => ipcRenderer.invoke('delivery:assign', data),
  updateDelivery: (data) => ipcRenderer.invoke('delivery:updateStatus', data),
  getTodayDeliveries: () => ipcRenderer.invoke('delivery:getToday'),

  // Dashboard
  getDashboardSummary: () => ipcRenderer.invoke('dashboard:getSummary'),

  // Reports
  getDailyReport: (date) => ipcRenderer.invoke('reports:daily', date),
  getDateRangeReport: (data) => ipcRenderer.invoke('reports:dateRange', data),
  getStaffPerformance: () => ipcRenderer.invoke('reports:staffPerformance'),
  getTableUtilization: () => ipcRenderer.invoke('reports:tableUtilization'),

  // Settings
  getSettings: () => ipcRenderer.invoke('settings:getAll'),
  setSetting: (data) => ipcRenderer.invoke('settings:set', data),
})
