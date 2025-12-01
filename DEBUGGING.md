# Debugging Guide

## Quick Debugging Steps

1. **Open Chrome DevTools** on your Prefect page (F12 or right-click → Inspect)
2. **Go to Console tab**
3. **Look for logs** starting with `[Prefect Notifier]`

## What to Check

### 1. Extension Loading
Look for these logs when the page loads:
```
[Prefect Notifier] Content script loading...
[Prefect Notifier] === INITIALIZATION START ===
[Prefect Notifier] CONFIG available: true
[Prefect Notifier] Background service worker started
```

**If you don't see these:**
- Extension might not be loaded
- Go to `chrome://extensions/` and check if extension is enabled
- Check if your domain matches the `matches` pattern in `manifest.json`

### 2. CONFIG Loading
Check for:
```
[Prefect Notifier] CONFIG loaded successfully
```

**If CONFIG is undefined:**
- Check `manifest.json` - `config.js` must be listed BEFORE `content.js` in the `js` array
- Reload the extension

### 3. URL Detection
When you navigate to a run page, you should see:
```
[Prefect Notifier] getRunIdFromUrl() called
[Prefect Notifier] Extracted run ID: <uuid>
[Prefect Notifier] Navigated TO run page
[Prefect Notifier] Starting monitoring for run: <uuid>
```

**If run ID is not detected:**
- Check the URL - it should contain `/flow-runs/` or `/runs/` followed by a UUID
- Check the pathname in the logs

### 4. API Polling
You should see regular logs like:
```
[Prefect Notifier] Poll interval tick
[Prefect Notifier] checkRunStatus() called
[Prefect Notifier] Fetching API: /api/flow_runs/<uuid>
[Prefect Notifier] API response: { status: 200, ok: true }
[Prefect Notifier] API data received: { ... }
```

**If API fails:**
- Check the status code in logs
- Verify the API endpoint is correct for your Prefect version
- Check browser Network tab for the actual request

### 5. State Changes
When a state changes:
```
[Prefect Notifier] STATE CHANGE DETECTED!
[Prefect Notifier] State changed: Running → Completed
[Prefect Notifier] playSound() called
[Prefect Notifier] sendNotification() called
```

**If state changes aren't detected:**
- Check the API response structure - verify `data.state.name` exists
- Check if `lastState` is being set correctly

### 6. Navigation Detection
When navigating (SPA):
```
[Prefect Notifier] history.pushState intercepted
[Prefect Notifier] handleUrlChange() called
```

**If navigation isn't detected:**
- Prefect might use a different navigation method
- Check if `popstate` events fire instead

### 7. Notifications
Check background service worker logs:
- Open `chrome://extensions/`
- Click "service worker" link next to the extension
- Look for notification creation logs

**If notifications don't appear:**
- Check Chrome notification permissions
- Verify `showNotifications: true` in config.js
- Check background service worker console for errors

### 8. Sounds
Check for:
```
[Prefect Notifier] Playing sound: chrome-extension://.../sounds/success.wav
[Prefect Notifier] Sound played successfully
```

**If sounds don't play:**
- Check if sound files exist in `sounds/` directory
- Verify `playSounds: true` in config.js
- Check for autoplay blocking (browser blocks until user interaction)
- Verify `web_accessible_resources` in manifest.json includes sound files

## Common Issues

### Extension Not Loading
- Domain mismatch: Check `manifest.json` `matches` array
- Extension disabled: Check `chrome://extensions/`
- Reload extension after making changes

### CONFIG Not Available
- Script order: `config.js` must come before `content.js` in manifest
- Syntax error in config.js: Check console for errors

### API 404 Errors
- Verify API endpoint: Might be `/api/v1/flow_runs/` instead of `/api/flow_runs/`
- Check Prefect version/API structure
- Verify you're authenticated (check Network tab)

### No State Changes Detected
- Check API response structure
- Verify state names match config.js (case-sensitive)
- Check if run is already in terminal state when you navigate to it

### Navigation Not Working
- Prefect might use different SPA framework
- Check if URL actually changes (might be hash-based routing)
- Try refreshing the page manually

## Configuring Logging Levels

Edit `config.js` to control logging:

```javascript
const CONFIG = {
  // Standard debug logging - shows important events
  debug: true,  // Set to false to disable standard logs

  // Verbose debug logging - shows detailed information including:
  // - API request/response details
  // - Navigation interception details
  // - Function call traces
  // - Timestamps on all logs
  verboseDebug: false,  // Set to true for maximum detail
};
```

**Logging Levels:**
- **Critical logs**: Always shown (initialization, errors)
- **Standard logs** (`debug: true`): Important events, state changes, API calls
- **Verbose logs** (`verboseDebug: true`): Detailed traces, function calls, full API responses

**Recommended:**
- For normal use: `debug: true, verboseDebug: false`
- For troubleshooting: `debug: true, verboseDebug: true`
- For production: `debug: false, verboseDebug: false`

