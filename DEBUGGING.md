# Debugging Guide

## Discovery Debug Logging

The discovery module includes comprehensive debug logging to help troubleshoot device discovery issues.

### Enabling Debug Logging

Set the `DEBUG` environment variable to include `denoatv`:

```bash
# Enable denoatv debug logging
DEBUG=denoatv deno run --allow-net --allow-run examples/discovery.ts

# Or in your shell configuration
export DEBUG=denoatv
```

### Debug Output

When enabled, you'll see detailed logs like:

```
[denoatv:discovery] Starting discovery with timeout: 10000
[denoatv:discovery] Processing AirPlay device: "Media Room (2)"
[denoatv:discovery] Resolved "Media Room (2)": model=Playbase, address=Media-Room-2.local
[denoatv:discovery] ✗ "Media Room (2)" filtered out (model: Playbase)
[denoatv:discovery] Processing AirPlay device: "Basement"
[denoatv:discovery] Resolved "Basement": model=AppleTV14,1, address=Basement.local
[denoatv:discovery] ✓ "Basement" is an Apple TV (model: AppleTV14,1)
[denoatv:discovery]   Companion-link failed, using default port 49153: Companion-link timeout
[denoatv:discovery] Processing AirPlay device: "Living Room"
[denoatv:discovery] Resolved "Living Room": model=AppleTV14,1, address=Living-Room.local
[denoatv:discovery] ✓ "Living Room" is an Apple TV (model: AppleTV14,1)
[denoatv:discovery]   Using companion-link port: 49153
[denoatv:discovery] Found 2 Apple TV devices
[denoatv:discovery] Discovery complete: 2 devices found
```

### What Gets Logged

1. **Discovery Start/End**: Timeout settings and final device count
2. **Device Processing**: Each discovered AirPlay device
3. **Model Resolution**: TXT record parsing and model detection
4. **Filtering Decisions**: Why devices are accepted or rejected
   - ✓ Accepted as Apple TV
   - ✗ Filtered out (with reason)
   - ⚠ Fallback to name-based filtering
5. **Port Resolution**: Companion-link success/failure and fallback
6. **Errors**: Resolution failures and fallback behavior

### Troubleshooting Common Issues

#### No Devices Found

Look for:
```
[denoatv:discovery] Found 0 Apple TV devices
```

Causes:
- No Apple TVs on network
- Apple TVs not advertising AirPlay service
- Firewall blocking mDNS (port 5353)

#### Wrong Devices Found

Look for filtering logs:
```
[denoatv:discovery] ✗ "Sonos Speaker" filtered out (model: Play:5)
```

If non-Apple TV devices are accepted, check:
- Model field in TXT records
- Name-based filtering patterns

#### Port Issues

Look for companion-link logs:
```
[denoatv:discovery]   Companion-link failed, using default port 49153
```

If connections fail:
- Verify port 49153 is open
- Check if device uses non-standard MRP port
- Enable debug to see actual port resolution

#### Slow Discovery

Look for timeout logs:
```
[denoatv:discovery]   Companion-link failed, using default port 49153: Companion-link timeout
```

Discovery performance factors:
- Companion-link timeout: 3 seconds per device
- DNS-SD lookup timeout: 5 seconds per device
- Overall discovery timeout: 10 seconds default

### Configuration Constants

Key constants in `src/discovery/dns-sd.ts`:

```typescript
const DEFAULT_MRP_PORT = 49153;           // Default MRP port
const AIRPLAY_PORT = 7000;                // AirPlay port (not used for MRP)
const COMPANION_LINK_TIMEOUT = 3000;      // Companion-link query timeout (ms)
const DNS_SD_LOOKUP_TIMEOUT = 5000;       // DNS-SD lookup timeout (ms)
const DNS_SD_HOSTNAME_TIMEOUT = 3000;     // Hostname resolution timeout (ms)
const DEFAULT_DISCOVERY_TIMEOUT = 10000;  // Overall discovery timeout (ms)
```

These can be modified if needed for your environment.
