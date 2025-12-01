# Prefect Run Notifier

A Chrome extension that automatically monitors Prefect flow run pages and plays sounds/shows system notifications when run states change (running, completed, failed, etc.).

## Features

- **Automatic monitoring**: No clicking required - monitors all open Prefect tabs automatically
- **SPA support**: Properly detects navigation within Prefect's single-page application
- **Multiple tab support**: Each tab monitors independently
- **Distinct sounds**: Different notification sounds for success, failure, running, and cancelled states
- **System notifications**: Native Chrome notifications with run details
- **Configurable**: Customize poll intervals, sounds, and notification behavior

## Installation

1. **Clone or download** this repository

2. **Configure your Prefect domain(s)** (Recommended):

   The extension injects on all pages but only activates on configured Prefect URLs. By default, it's configured to match `https://prefect*/*`. To customize:
   - Right-click the extension icon → **Options**
   - Add your Prefect instance URLs in the "Prefect URLs" section
   - URLs can be patterns with wildcards (e.g., `https://prefect*/*`) or full URLs (e.g., `https://your-prefect-instance.com`)
   
   **Note**: The manifest uses broad match patterns (`https://*/*`, `http://*/*`) to inject the script, but the extension only runs on pages matching your configured Prefect URLs.

3. **Load the extension in Chrome**:
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable **Developer mode** (toggle in the top right)
   - Click **Load unpacked**
   - Select the extension directory (this folder)

4. **Grant permissions** when prompted for notifications

## Usage

Once installed, the extension works automatically:

1. Navigate to any Prefect flow run page (URLs containing `/flow-runs/` or `/runs/` with a UUID)
2. The extension detects the run and starts monitoring
3. When the run state changes, you'll hear a sound and see a notification
4. Navigate away from the run page and monitoring stops automatically

### Multiple Tabs

Each tab monitors independently. You can have multiple run pages open and each will be monitored separately.

## Configuration

### Using the Options Page (Recommended)

You can configure the extension through the browser options page:

1. **Right-click the extension icon** in Chrome's toolbar and select **Options**, OR
2. Go to `chrome://extensions/`, find "Prefect Run Notifier", and click **Options**

The options page allows you to configure:
- **Prefect URLs**: Add or remove Prefect instance URLs to monitor (supports wildcards like `https://prefect*/*`)
- **Poll Interval**: How often to check for status updates (in milliseconds)
- **Play Sounds**: Enable/disable notification sounds
- **Show Notifications**: Enable/disable system notifications
- **Debug Settings**: Enable debug or verbose debug logging
- **State Notifications**: Enable/disable notifications for specific run states

**Note**: Sound file mappings (which WAV file plays for each state) are configured in `config.js` and cannot be changed through the options page.

Settings are saved automatically and apply to all Prefect tabs. You may need to reload Prefect pages for some changes to take effect.

### Manual Configuration (Advanced)

You can still edit `config.js` directly for advanced configuration. Note that settings saved via the options page will override manual edits to `config.js`.

```javascript
const CONFIG = {
  // Poll interval in milliseconds (default: 3 seconds)
  pollInterval: 3000,

  // Map states to sound files (set to null to disable sound for a state)
  stateToSound: {
    "Completed": "sounds/success.wav",
    "Failed": "sounds/failure.wav",
    "Running": "sounds/running.wav",
    // ...
  },

  // Enable/disable notifications and sounds
  showNotifications: true,
  playSounds: true,

  // Debug logging - shows important events and state changes
  debug: true,

  // Verbose debug logging - shows detailed traces, API responses, and function calls
  // Set to true for troubleshooting, false to reduce console noise
  verboseDebug: false,
};
```

## File Structure

```text
prefect-sound/
├── manifest.json      # Extension configuration
├── content.js         # Main monitoring script
├── background.js      # Service worker for notifications
├── config.js          # Configuration loader (loads from storage)
├── options.html       # Options page UI
├── options.js         # Options page logic
├── sounds/            # Notification sounds
│   ├── success.wav
│   ├── failure.wav
│   ├── running.wav
│   └── cancelled.wav
├── icons/             # Extension icons
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

## How It Works

1. **Content Script Injection**: The extension injects `content.js` into pages matching your configured Prefect domains

2. **URL Detection**: The script monitors URL changes (including SPA navigation via `pushState`/`popState`) to detect when you're on a flow run page

3. **API Polling**: When on a run page, it polls the Prefect API (`/api/flow_runs/{runId}`) every few seconds to check the run state

4. **State Change Detection**: When the state changes, it plays a sound and sends a notification through the background service worker

5. **Smart Initialization**: The first state check doesn't trigger notifications (to avoid alerting on already-finished runs when you first navigate to them)

## Troubleshooting

### No sound plays

- Make sure you've interacted with the tab at least once (browsers block autoplay until user interaction)
- Check that `playSounds` is `true` in `config.js`
- Verify the sound files exist in the `sounds/` directory

### No notifications appear

- Ensure Chrome has permission to show notifications
- Check that `showNotifications` is `true` in `config.js`

### Extension not detecting run pages

- Verify your domain is correctly added to `manifest.json`
- Make sure the URL contains `/flow-runs/` or `/runs/` followed by a UUID
- Enable debug mode in `config.js` and check the browser console for logs

### API errors in console

- The extension expects Prefect's standard API at `/api/flow_runs/{id}`
- If your Prefect instance uses a different API path, you'll need to modify `content.js`

## Adding Custom Sounds

Replace the WAV files in the `sounds/` directory with your own. Keep them small (under 50KB) for best performance. Update the file references in `config.js` if you use different filenames.

**Need better sounds?** See [SOUNDS_GUIDE.md](SOUNDS_GUIDE.md) for:

- Recommended free sound sources
- How to optimize sound files
- Conversion tips
- Suggested sound types for each state

## Development

To modify the extension:

1. Make your changes to the source files
2. Go to `chrome://extensions/`
3. Click the refresh icon on the extension card
4. Reload any Prefect pages to pick up the changes

## License

MIT License - feel free to modify and distribute.
