/**
 * Remote control command implementations for Apple TV devices.
 * 
 * This module provides a high-level interface for sending remote control
 * commands to Apple TV devices through the Media Remote Protocol (MRP).
 * It handles command serialization and response processing.
 * 
 * @module RemoteControl
 */

import type { MRPClient } from "../protocols/mrp/client.ts";
import type { MRPCommand } from "../protocols/mrp/types.ts";
import { MRPCommandType } from "../protocols/mrp/types.ts";
import type { CommandResult } from "./types.ts";

/**
 * Remote control command handler for Apple TV devices.
 * 
 * This class provides methods for sending various remote control commands
 * to Apple TV devices, including navigation, playback, volume, and power
 * control commands. All commands are sent through the underlying MRP client.
 * 
 * @example
 * ```typescript
 * const remote = new RemoteControl(mrpClient);
 * 
 * // Navigation commands
 * await remote.up();
 * await remote.select();
 * 
 * // Playback commands
 * await remote.play();
 * await remote.pause();
 * 
 * // Volume commands
 * await remote.volumeUp();
 * await remote.setVolume(0.5);
 * ```
 */
/**
 * MRP client interface for duck-typed testing support.
 * Defines only the methods actually used by RemoteControl.
 */
interface MRPClientLike {
  sendCommand(command: MRPCommand): Promise<{success: boolean; data?: unknown; error?: string}>;
}

export class RemoteControl {
  /** MRP client for sending commands to the device */
  private client: MRPClientLike;

  /**
   * Creates a new remote control instance.
   *
   * @param client - MRP client for communication with the device
   *
   * @example
   * ```typescript
   * const remote = new RemoteControl(mrpClient);
   * ```
   */
  constructor(client: MRPClient | MRPClientLike) {
    this.client = client;
  }

  /**
   * Navigation commands
   */
  up(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.UP });
  }

  down(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.DOWN });
  }

  left(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.LEFT });
  }

  right(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.RIGHT });
  }

  select(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.SELECT });
  }

  menu(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.MENU });
  }

  home(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.HOME });
  }

  topMenu(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.TOP_MENU });
  }

  /**
   * Playback commands
   */
  play(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.PLAY });
  }

  pause(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.PAUSE });
  }

  stop(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.STOP });
  }

  next(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.NEXT });
  }

  previous(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.PREVIOUS });
  }

  skipForward(seconds: number = 15): Promise<CommandResult> {
    return this.sendCommand({ 
      type: MRPCommandType.SKIP_FORWARD,
      parameters: { seconds }
    });
  }

  skipBackward(seconds: number = 15): Promise<CommandResult> {
    return this.sendCommand({ 
      type: MRPCommandType.SKIP_BACKWARD,
      parameters: { seconds }
    });
  }

  /**
   * Volume commands
   */
  volumeUp(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.VOLUME_UP });
  }

  volumeDown(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.VOLUME_DOWN });
  }

  setVolume(level: number): Promise<CommandResult> {
    if (level < 0 || level > 100) {
      return Promise.resolve({
        success: false,
        error: 'Volume level must be between 0 and 100'
      });
    }

    return this.sendCommand({ 
      type: MRPCommandType.SET_VOLUME,
      parameters: { level }
    });
  }

  mute(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.MUTE });
  }

  /**
   * Power commands
   */
  turnOn(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.TURN_ON });
  }

  turnOff(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.TURN_OFF });
  }

  /**
   * App control commands
   */
  launchApp(bundleId: string): Promise<CommandResult> {
    return this.sendCommand({ 
      type: MRPCommandType.LAUNCH_APP,
      parameters: { bundleId }
    });
  }

  getApps(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.GET_APPS });
  }

  getCurrentApp(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.GET_CURRENT_APP });
  }

  /**
   * Media info commands
   */
  getNowPlaying(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.GET_NOW_PLAYING });
  }

  getPlaybackState(): Promise<CommandResult> {
    return this.sendCommand({ type: MRPCommandType.GET_PLAYBACK_STATE });
  }

  /**
   * Send a raw command to the device
   */
  private async sendCommand(command: MRPCommand): Promise<CommandResult> {
    try {
      const response = await this.client.sendCommand(command);
      return {
        success: response.success,
        data: response.data,
        error: response.error
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}
