# denoatv

A Deno-native Apple TV remote control library using the Media Remote Protocol (MRP). This library provides a clean, TypeScript-first API for controlling Apple TV devices from Deno applications.

## Features

- 🔍 **Device Discovery** - Automatically find Apple TV devices on your network
- 🎮 **Remote Control** - Full remote control functionality (navigation, playback, volume)
- 📱 **App Management** - Launch apps and get app information
- 🎵 **Media Info** - Get currently playing media and playback state
- ⚡ **Real-time Events** - Listen for state changes and media updates
- 🔒 **Authentication** - Secure pairing and credential management
- 🌐 **Cross-runtime** - Designed to work with Deno, Node.js, and other JavaScript runtimes

## Installation

```bash
# Using JSR (when published)
import { AppleTV } from "jsr:@denoatv/core@0.1.0";

# Or clone and use locally
git clone https://github.com/yourusername/denoatv.git
cd denoatv
```

## Quick Start

```typescript
import { AppleTV } from "./mod.ts";

// Discover devices
const devices = await AppleTV.discoverDevices();
console.log(`Found ${devices.length} Apple TV(s)`);

// Connect to the first device
const appleTV = new AppleTV(devices[0]);
await appleTV.connect();

// Control the Apple TV
await appleTV.home();        // Press home button
await appleTV.select();      // Press select button
await appleTV.play();        // Press play button
await appleTV.volumeUp();    // Increase volume

// Get media information
const nowPlaying = await appleTV.getNowPlaying();
console.log(`Now playing: ${nowPlaying.title} - ${nowPlaying.artist}`);

// Disconnect
await appleTV.disconnect();
```

## API Reference

### AppleTV Class

#### Constructor
```typescript
const appleTV = new AppleTV(deviceInfo);
```

#### Connection Methods
```typescript
await appleTV.connect(options?: ConnectionOptions);
await appleTV.disconnect();
appleTV.isConnected(): boolean;
appleTV.getConnectionState(): ConnectionState;
```

#### Navigation Commands
```typescript
await appleTV.up();
await appleTV.down();
await appleTV.left();
await appleTV.right();
await appleTV.select();
await appleTV.menu();
await appleTV.home();
await appleTV.topMenu();
```

#### Playback Commands
```typescript
await appleTV.play();
await appleTV.pause();
await appleTV.stop();
await appleTV.next();
await appleTV.previous();
await appleTV.skipForward(seconds?: number);
await appleTV.skipBackward(seconds?: number);
```

#### Volume Commands
```typescript
await appleTV.volumeUp();
await appleTV.volumeDown();
await appleTV.setVolume(level: number); // 0-100
await appleTV.mute();
```

#### Power Commands
```typescript
await appleTV.turnOn();
await appleTV.turnOff();
```

#### App Control
```typescript
await appleTV.launchApp(bundleId: string);
const apps = await appleTV.getInstalledApps();
const currentApp = await appleTV.getCurrentApp();
```

#### Media Information
```typescript
const nowPlaying = await appleTV.getNowPlaying();
const playbackState = await appleTV.getPlaybackState();
```

#### Event Handling
```typescript
appleTV.on('connected', () => console.log('Connected!'));
appleTV.on('disconnected', () => console.log('Disconnected!'));
appleTV.on('nowPlayingChanged', (info) => console.log('Now playing:', info.title));
appleTV.on('playbackStateChanged', (state) => console.log('Playback:', state));
appleTV.on('appChanged', (app) => console.log('App:', app.displayName));
```

### Static Methods

#### Device Discovery
```typescript
// Discover all devices
const devices = await AppleTV.discoverDevices(timeout?: number);

// Discover specific device
const device = await AppleTV.discoverDevice(identifier: string, timeout?: number);
```

## Examples

### Basic Remote Control
```typescript
import { AppleTV } from "./mod.ts";

const devices = await AppleTV.discoverDevices();
const appleTV = new AppleTV(devices[0]);

await appleTV.connect();

// Navigate and control
await appleTV.home();
await appleTV.down();
await appleTV.select();

await appleTV.disconnect();
```

### Media Player
```typescript
import { AppleTV } from "./mod.ts";

const appleTV = new AppleTV(device);
await appleTV.connect();

// Listen for media changes
appleTV.on('nowPlayingChanged', (info) => {
  console.log(`🎵 ${info.title} - ${info.artist}`);
});

appleTV.on('playbackStateChanged', (state) => {
  console.log(`▶️ ${state}`);
});

// Control playback
await appleTV.play();
await appleTV.next();
await appleTV.setVolume(75);
```

### App Launcher
```typescript
import { AppleTV } from "./mod.ts";

const appleTV = new AppleTV(device);
await appleTV.connect();

// Get installed apps
const apps = await appleTV.getInstalledApps();
console.log('Installed apps:', apps.map(app => app.displayName));

// Launch specific app
await appleTV.launchApp('com.netflix.Netflix');
```

## Development

### Running Tests
```bash
deno test
```

### Running Examples
```bash
# Device discovery
deno run --allow-net examples/discovery.ts

# Basic remote control
deno run --allow-net examples/basic-remote.ts
```

### Building
```bash
deno task dev  # Run tests in watch mode
deno task fmt  # Format code
deno task lint # Lint code
```

## Requirements

- Deno 1.40+
- Apple TV with tvOS 7.0+
- Devices on the same network

## Supported Apple TV Models

- Apple TV (4th generation)
- Apple TV HD
- Apple TV 4K (1st, 2nd, 3rd generation)

## Protocol Support

This library implements the Media Remote Protocol (MRP) for Apple TV control. It does not include AirPlay streaming capabilities in the current version.

## License

MIT License - see LICENSE file for details.

## Contributing

Contributions are welcome! Please read the contributing guidelines and submit pull requests for any improvements.

## Roadmap

- [ ] AirPlay streaming support
- [ ] Enhanced error handling
- [ ] Connection pooling
- [ ] Raycast extension integration
- [ ] HomeKit integration
- [ ] Voice control support
