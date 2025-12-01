# Finding and Adding Better Notification Sounds

## Requirements

- **Format**: WAV or MP3 (WAV recommended for best browser compatibility)
- **Size**: Keep under 50KB each for best performance
- **Duration**: 0.5-2 seconds (short notification sounds work best)
- **License**: Make sure you have permission to use the sounds

## Recommended Sources

### Free Sound Libraries

1. **Freesound.org** (https://freesound.org)
   - Huge library of free sounds
   - Search for: "notification", "alert", "success", "error", "chime", "ding"
   - Filter by: Duration (short), License (CC0 or CC BY)
   - Good tags: `notification`, `alert`, `success`, `error`, `chime`, `bell`, `ding`

2. **Zapsplat** (https://www.zapsplat.com)
   - Free with account (registration required)
   - Professional quality sounds
   - Search: "notification", "alert", "success", "error"

3. **Mixkit** (https://mixkit.co/free-sound-effects/)
   - Free sound effects
   - Good selection of notification sounds
   - No attribution required

4. **Pixabay** (https://pixabay.com/sound-effects/)
   - Free sounds
   - Search for notification sounds
   - Good quality

5. **OpenGameArt** (https://opengameart.org)
   - Free game sounds
   - Search for "notification" or "ui"

### System Sounds

You can also extract sounds from your operating system:

- **macOS**: `/System/Library/Sounds/` (Basso, Blow, Bottle, Frog, Funk, Glass, Hero, Morse, Ping, Pop, Purr, Sosumi, Submarine, Tink)
- **Windows**: `C:\Windows\Media\` (Windows notification sounds)
- **Linux**: `/usr/share/sounds/`

### Creating Your Own

If you want to create custom sounds:
- **Audacity** (free): Record or generate tones
- **Online tone generators**: Create simple beeps/chimes
- **Text-to-speech**: Some TTS services can generate notification sounds

## Suggested Sound Types

### Success/Completed
- Pleasant chime or bell
- Ascending tone
- "Success" or "Done" sound
- Examples: "ding", "chime", "success", "complete"

### Failure/Error
- Alert tone
- Descending tone
- Warning sound
- Examples: "alert", "error", "warning", "fail"

### Running/In Progress
- Subtle notification
- Gentle ping
- Soft chime
- Examples: "ping", "notify", "start"

### Cancelled
- Neutral tone
- Short beep
- Examples: "cancel", "stop", "neutral"

## How to Add New Sounds

1. **Download or create** your sound files
2. **Convert to WAV** if needed (use Audacity or online converter)
3. **Optimize size**:
   - Keep duration short (0.5-2 seconds)
   - Use mono instead of stereo (halves file size)
   - Reduce sample rate if needed (22050 Hz is fine for notifications)
4. **Rename** files to match your needs:
   - `success.wav`
   - `failure.wav`
   - `running.wav`
   - `cancelled.wav`
5. **Replace** files in the `sounds/` directory
6. **Update** `config.js` if you use different filenames
7. **Reload** the extension in Chrome (`chrome://extensions/` → refresh icon)

## Quick Conversion Tips

### Using Audacity (Free)
1. Open your sound file
2. **Tracks → Mix → Mix and Render** (if stereo, convert to mono)
3. **Tracks → Resample** → Set to 22050 Hz
4. **File → Export → Export as WAV**
5. Choose "WAV (Microsoft)" format
6. Check file size - if > 50KB, reduce duration or sample rate further

### Using FFmpeg (Command Line)
```bash
# Convert to WAV, mono, 22050 Hz sample rate
ffmpeg -i input.mp3 -ac 1 -ar 22050 -t 2 output.wav

# Trim to 2 seconds and optimize
ffmpeg -i input.wav -t 2 -ac 1 -ar 22050 output.wav
```

### Online Converters
- **CloudConvert** (https://cloudconvert.com)
- **Online-Convert** (https://www.online-convert.com)
- **Convertio** (https://convertio.co)

## Testing Sounds

After adding new sounds:
1. Reload the extension
2. Navigate to a Prefect run page
3. Trigger a state change (or wait for one)
4. Verify the sound plays correctly
5. Check browser console for any errors

## Recommended Sound Sets

### Professional/Modern
- Search Freesound for: "modern notification", "ui sound", "interface sound"
- Look for clean, crisp tones

### Classic/Retro
- Search for: "retro notification", "8-bit", "chiptune"
- Nostalgic game-style sounds

### Minimal/Subtle
- Search for: "soft ping", "gentle chime", "subtle notification"
- Less intrusive sounds

## File Size Optimization

If your sounds are too large:
1. **Reduce duration**: Trim to 1-2 seconds max
2. **Convert to mono**: Stereo → Mono halves the size
3. **Lower sample rate**: 22050 Hz is sufficient (CD quality is 44100 Hz)
4. **Use MP3**: If still too large, MP3 compression can help (but WAV is preferred)

## License Notes

- **CC0**: Public domain, use freely
- **CC BY**: Attribution required (usually fine for personal use)
- **Commercial**: Check license for commercial use restrictions
- Always check the license before using sounds!

