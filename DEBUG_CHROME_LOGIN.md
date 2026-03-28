# Chrome Login Flickering - Debugging Guide

## 🔧 Browser Console Debug Steps

### 1. Open Chrome DevTools
- Press `F12` or `Ctrl+Shift+I` (Windows) / `Cmd+Option+I` (Mac)
- Go to **Console** tab

### 2. Monitor localStorage during login
```javascript
// Run this in the Chrome console BEFORE logging in:
const observer = {
  state: {},
  check: () => {
    const current = {
      token: localStorage.getItem('webos_token'),
      username: localStorage.getItem('webos_username'),
      rememberDevice: localStorage.getItem('webos_remember_device'),
      timestamp: new Date().toLocaleTimeString()
    }
    
    if (JSON.stringify(current) !== JSON.stringify(observer.state)) {
      console.log('📦 localStorage changed:', current)
      observer.state = current
    }
  }
}

// Check every 200ms
setInterval(observer.check, 200)
observer.check()
```

### 3. Monitor events during login
```javascript
// Run this before logging in to see all events:
['login', 'logout'].forEach(eventName => {
  window.addEventListener(eventName, (e) => {
    console.log(`🎯 Event fired: ${eventName}`, {
      timestamp: new Date().toLocaleTimeString(),
      detail: e.detail
    })
  }, true)
})
```

### 4. Monitor isLoggedIn state changes
```javascript
// Open Components tab in Vue DevTools (requires Vue plugin)
// Find "TileMenuLayout"
// Watch the "isLoggedIn" property in Inspector
```

### 5. Check Network tab
- Go to **Network** tab
- Filter by `XHR/Fetch` requests
- Look for:
  - POST `/api/auth/login` - should return 200 with token
  - POST `/api/auth/verify` - should return 200 if token is valid
  - Any 401 responses indicate auth failure

### 6. Check the exact error
```javascript
// In console, clear and check API base URL
console.log('API Base:', localStorage.getItem('webos_token') ? '✅ Token exists' : '❌ No token')

// Try manual API call
fetch('/api/auth/verify', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer ' + localStorage.getItem('webos_token'),
    'Content-Type': 'application/json'
  }
}).then(r => {
  console.log('Response status:', r.status)
  return r.json()
}).then(data => console.log('Response:', data))
  .catch(err => console.error('Error:', err))
```

## 📊 What to Report

If Chrome login still fails after applying the fix, please check:

1. **Console Errors**: Any red error messages in console?
2. **Network Requests**: 
   - Does POST `/api/auth/login` return 200?
   - What is the response?
   - Is the token returned?
3. **localStorage State**: 
   - After login, does `webos_token` appear in localStorage?
   - With the observer above, does the state change?
4. **UI State**: 
   - Does TileMenuLayout's `isLoggedIn` change to true?
   - Or does it stay false?
5. **Timeline**:
   - What's the exact sequence of events?
   - How long between login click and error/logout?

## 🔍 Expected Behavior (After Fix)

### Correct Flow:
1. User enters password and clicks login
2. Console shows: `✅ 登录中 (Login ongoing...)`
3. POST to `/api/auth/login` returns 200
4. Console shows: `✅ LoginPage: 登录成功 (Login successful)`
5. Console shows: `✅ TileMenuLayout: 登录成功，token已接收`
6. localStorage shows `webos_token` is saved
7. UI transitions to main menu (stops showing LoginPage)
8. Console shows: `✅ TileMenuLayout: 切换到主菜单，当前用户: 用户`

### If Flickering Occurs:
- You'll see logout event triggered immediately after login
- Console will show: `🔴 检测到登出事件`
- Token will be cleared from localStorage
- UI will revert to LoginPage
- This indicates the fix incomplete or server-side issue

## ✅ Solution Applied

### Files Changed:
1. **src/layouts/TileMenuLayout.vue**
   - Added `@login="handleLoginSuccess"` to LoginPage component
   - Added `handleLoginSuccess()` function to update UI state
   - Now tracks isLoggedIn immediately after successful login

2. **src/views/LoginPage.vue**
   - Added username persistence to localStorage
   - Both password login and QR code login save username

### Expected Improvement:
- Chrome and Edge should now have identical login behavior
- UI state should update immediately when login succeeds
- No more login→logout cycling

## 🚀 Testing Instructions

### For Users:
1. Rebuild project: `npm run build`
2. Refresh browser (Ctrl+Shift+Delete, then reload)
3. Try logging in with Chrome
4. Check if UI transitions to main menu (no more LoginPage)
5. If still flickering, use debug steps above and report findings

### For Developers:
1. Set breakpoints in:
   - `LoginPage.vue` handleLogin() line 140
   - `TileMenuLayout.vue` handleLoginSuccess() line 180
2. Single-step through execution
3. Verify each step reaches expected code
4. Check browser console for any thrown errors

## 📞 Report Template

If issue persists, include:
```
Browser: Chrome version X.X.X
OS: Windows 10/11 or macOS
Error: (copy exact error from console)

Steps:
1. Enter password
2. Click login
3. [What happens?]

Console Output:
[Paste relevant console logs]

localStorage after login attempt:
- webos_token: [present/absent]
- webos_username: [present/absent]

Network requests shown:
[List any failed requests]

isLoggedIn state (from Vue DevTools):
[Does it change to true? Or stay false?]
```
