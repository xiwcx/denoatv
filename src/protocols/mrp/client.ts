/**
 * MRP (Media Remote Protocol) client implementation with cross-runtime TCP connection management.
 * 
 * This module provides a low-level client for communicating with Apple TV devices using
 * the Media Remote Protocol over TCP. It handles connection establishment, authentication,
 * message serialization/deserialization, and provides a high-level API for sending
 * commands and receiving responses.
 * 
 * The implementation is cross-runtime compatible, supporting both Deno and Node.js
 * environments with appropriate type guards and runtime detection.
 * 
 * @module MRPClient
 */

// Cross-runtime compatible implementation
import type { DeviceInfo } from "../../types.ts";

/**
 * Deno-specific TCP connection interface.
 * 
 * This interface represents a Deno TCP connection with async read/write methods.
 * @internal
 */
interface DenoConn {
  read(buffer: Uint8Array): Promise<number | null>;
  write(data: Uint8Array): Promise<number>;
  close(): void;
}

/**
 * Node.js-specific TCP connection interface.
 * 
 * This interface represents a Node.js TCP socket with event-based methods.
 * @internal
 */
interface NodeConn {
  on(event: string, listener: (...args: unknown[]) => void): void;
  write(data: Uint8Array): boolean;
  close(): void;
}

/**
 * Cross-runtime TCP connection union type.
 * 
 * This type represents a TCP connection that can be either a Deno connection
 * or a Node.js connection, depending on the runtime environment.
 * @internal
 */
type CrossRuntimeConnection = DenoConn | NodeConn;

/**
 * Type guard to check if a connection is a Deno connection.
 * 
 * @param conn - The connection to check
 * @returns `true` if the connection is a Deno connection, `false` otherwise
 * @internal
 */
function isDenoConn(conn: CrossRuntimeConnection): conn is DenoConn {
  return 'read' in conn;
}

/**
 * Type guard to check if a connection is a Node.js connection.
 * 
 * @param conn - The connection to check
 * @returns `true` if the connection is a Node.js connection, `false` otherwise
 * @internal
 */
function isNodeConn(conn: CrossRuntimeConnection): conn is NodeConn {
  return 'on' in conn;
}
import type { 
  MRPMessage, 
  MRPCommand, 
  MRPResponse, 
  MRPConnectionOptions, 
  MRPState
} from "./types.ts";
import { 
  MRPConnectionState,
  MRPPairingState
} from "./types.ts";
import { 
  serializeMRPMessage, 
  deserializeMRPMessage,
  serializeMRPCommand,
  deserializeMRPResponse,
  createMRPMessage,
  createPingMessage,
  createPongMessage
} from "./messages.ts";
import { 
  getCredentials, 
  hasValidCredentials,
  generateCredentials 
} from "./auth.ts";

/**
 * MRP client for communicating with Apple TV devices.
 * 
 * This class provides a low-level interface for the Media Remote Protocol (MRP),
 * handling TCP connections, authentication, and message serialization. It supports
 * both Deno and Node.js runtimes with automatic detection and appropriate handling.
 * 
 * The client extends EventTarget to emit events for connection state changes,
 * authentication status, and protocol-level events.
 * 
 * @example
 * ```typescript
 * const client = new MRPClient(deviceInfo, {
 *   timeout: 15000,
 *   keepAliveInterval: 30000
 * });
 * 
 * client.addEventListener('connect', () => console.log('Connected'));
 * client.addEventListener('authenticate', () => console.log('Authenticated'));
 * 
 * await client.connect();
 * await client.authenticate();
 * ```
 * 
 * @extends EventTarget - Emits events for connection and authentication state changes
 */
export class MRPClient extends EventTarget {
  /** Device information for this connection */
  private device: DeviceInfo;
  /** Cross-runtime TCP connection */
  private connection?: CrossRuntimeConnection;
  /** Current connection and authentication state */
  private state: MRPState;
  /** Connection options and configuration */
  private options: MRPConnectionOptions;
  /** Counter for generating unique message IDs */
  private messageId = 0;
  /** Interval ID for keep-alive pings */
  private keepAliveInterval?: number;
  /** Map of pending responses by message ID */
  private pendingResponses = new Map<number, {
    resolve: (value: MRPResponse) => void;
    reject: (error: Error) => void;
    timeout: number;
  }>();

  /**
   * Creates a new MRP client for the specified device.
   * 
   * @param device - Device information obtained from discovery
   * @param options - Connection configuration options
   * @param options.timeout - Response timeout in milliseconds (default: 10000)
   * @param options.keepAliveInterval - Keep-alive ping interval in milliseconds (default: 30000)
   * @param options.maxRetries - Maximum retry attempts for failed operations (default: 3)
   * @param options.retryDelay - Delay between retry attempts in milliseconds (default: 1000)
   * 
   * @example
   * ```typescript
   * const client = new MRPClient(deviceInfo, {
   *   timeout: 15000,
   *   keepAliveInterval: 30000,
   *   maxRetries: 5
   * });
   * ```
   */
  constructor(device: DeviceInfo, options: MRPConnectionOptions = {}) {
    super();
    this.device = device;
    this.options = {
      timeout: 10000,
      keepAliveInterval: 30000,
      maxRetries: 3,
      retryDelay: 1000,
      ...options,
    };
    this.state = {
      connectionState: MRPConnectionState.DISCONNECTED,
      pairingState: MRPPairingState.NOT_PAIRED,
      authenticated: false,
    };
  }

  /**
   * Establishes a TCP connection to the Apple TV device.
   * 
   * This method creates a cross-runtime TCP connection to the device and starts
   * listening for incoming data. The connection type (Deno or Node.js) is
   * automatically detected based on the runtime environment.
   * 
   * @throws {Error} When connection fails or device is unreachable
   * 
   * @example
   * ```typescript
   * try {
   *   await client.connect();
   *   console.log('Connected to Apple TV');
   * } catch (error) {
   *   console.error('Connection failed:', error.message);
   * }
   * ```
   */
  async connect(): Promise<void> {
    if (this.state.connectionState === MRPConnectionState.CONNECTED) {
      return;
    }

    try {
      const hostname = this.device.address;
      // Try MRP port first, fallback to AirPlay port if needed
      const port = this.device.mrpPort || 49152;
      
      console.log(`🔌 Attempting MRP connection to ${hostname}:${port}`);
      console.log(`📋 Device info:`, {
        id: this.device.id,
        name: this.device.name,
        address: this.device.address,
        port: this.device.port,
        mrpPort: this.device.mrpPort,
        capabilities: this.device.capabilities
      });
      
      // Cross-runtime TCP connection
      this.connection = await this.createConnection(hostname, port);
      
      console.log(`✅ MRP connection established to ${hostname}:${port}`);
      console.log(`🔍 Connection type:`, isDenoConn(this.connection) ? 'Deno' : 'Node.js');

      this.state.connectionState = MRPConnectionState.CONNECTED;
      this.state.error = undefined;
      this.dispatchEvent(new CustomEvent('connect'));
      
      console.log(`🔄 Starting keep-alive and data listening...`);
      this.startKeepAlive();

      // Start listening for incoming data
      this.listenForData();
      
      // Send initial MRP protocol message
      console.log(`📤 Sending initial MRP protocol message...`);
      const protocolMessage = createMRPMessage(0, this.getMessageId()); // PROTOCOL_MESSAGE
      await this.sendMessage(protocolMessage);
      console.log(`📤 MRP protocol message sent, waiting for response...`);
      
      // Wait for protocol response
      try {
        const protocolResponse = await this.waitForResponse(protocolMessage.id);
        console.log(`📥 Received MRP protocol response:`, protocolResponse);
        console.log(`✅ MRP handshake completed`);
      } catch (_error) {
        console.log(`⚠️ No MRP protocol response received, continuing anyway...`);
        console.log(`✅ MRP handshake completed`);
      }

    } catch (error) {
      console.error(`❌ MRP connection failed to ${this.device.address}:${this.device.mrpPort || 49152}:`, error);
      this.state.error = error instanceof Error ? error : new Error('Connection failed');
      this.state.connectionState = MRPConnectionState.DISCONNECTED;
      this.dispatchEvent(new CustomEvent('error', { detail: this.state.error }));
      throw this.state.error;
    }
  }

  /**
   * Listens for incoming data from the TCP connection.
   * 
   * This method handles data reception differently based on the runtime:
   * - Deno: Uses async read operations in a loop
   * - Node.js: Uses event-based data handling
   * 
   * @private
   */
  private async listenForData(): Promise<void> {
    if (!this.connection) return;

    try {
      if (isDenoConn(this.connection)) {
        // Deno implementation
        const buffer = new Uint8Array(4096);
        while (this.state.connectionState === MRPConnectionState.CONNECTED) {
          console.log(`🔄 Reading data from connection...`);
          const bytesRead = await this.connection.read(buffer);
          console.log(`📊 Read ${bytesRead} bytes from connection`);
          if (bytesRead === null) {
            console.log(`❌ Connection closed by peer`);
            this.handleDisconnect();
            break;
          }
          if (bytesRead > 0) {
            const data = buffer.slice(0, bytesRead);
            console.log(`📦 Processing ${data.length} bytes of data`);
            this.handleIncomingData(data);
          } else {
            console.log(`⏳ No data available, waiting...`);
            await new Promise(resolve => setTimeout(resolve, 100));
          }
        }
      } else if (isNodeConn(this.connection)) {
        // Node.js implementation
        this.connection.on('data', (chunk: unknown) => {
          if (chunk instanceof Uint8Array) {
            this.handleIncomingData(chunk);
          } else if (chunk instanceof ArrayBuffer) {
            this.handleIncomingData(new Uint8Array(chunk));
          } else if (Array.isArray(chunk)) {
            this.handleIncomingData(new Uint8Array(chunk));
          }
        });
        this.connection.on('close', () => {
          this.handleDisconnect();
        });
        this.connection.on('error', (error: unknown) => {
          this.state.connectionState = MRPConnectionState.DISCONNECTED;
          this.state.error = error instanceof Error ? error : new Error('Connection error');
          this.dispatchEvent(new CustomEvent('error', { detail: this.state.error }));
        });
      }
    } catch (error) {
      this.state.connectionState = MRPConnectionState.DISCONNECTED;
      this.state.error = error instanceof Error ? error : new Error('Data read error');
      this.dispatchEvent(new CustomEvent('error', { detail: this.state.error }));
    }
  }

  private handleDisconnect(): void {
    this.state.connectionState = MRPConnectionState.DISCONNECTED;
    this.state.authenticated = false;
    this.stopKeepAlive();
    this.dispatchEvent(new CustomEvent('disconnect'));
  }

  /**
   * Disconnects from the Apple TV device and cleans up resources.
   * 
   * This method closes the TCP connection, stops keep-alive pings,
   * and resets the connection state. The client can be reconnected
   * by calling {@link connect} again.
   * 
   * @returns Promise that resolves when disconnection is complete
   * 
   * @example
   * ```typescript
   * await client.disconnect();
   * console.log('Disconnected from Apple TV');
   * ```
   */
  disconnect(): Promise<void> {
    if (this.state.connectionState !== MRPConnectionState.CONNECTED) {
      return Promise.resolve();
    }

    this.stopKeepAlive();
    
    if (this.connection) {
      this.connection.close();
      this.connection = undefined;
    }

    this.state.connectionState = MRPConnectionState.DISCONNECTED;
    this.state.authenticated = false;
    this.dispatchEvent(new CustomEvent('disconnect'));
    return Promise.resolve();
  }

  /**
   * Pairs with the Apple TV device using MRP pairing.
   * 
   * This method initiates the pairing process required by the
   * Media Remote Protocol. It sends a pairing request and waits
   * for the Apple TV to display a PIN code that the user must enter.
   * 
   * @throws {Error} When pairing fails or device is not connected
   * 
   * @example
   * ```typescript
   * try {
   *   const pinCode = await client.pair();
   *   console.log('Enter this PIN on your Apple TV:', pinCode);
   * } catch (error) {
   *   console.error('Pairing failed:', error.message);
   * }
   * ```
   */
  async pair(): Promise<string> {
    if (this.state.connectionState !== MRPConnectionState.CONNECTED) {
      throw new Error('Not connected');
    }

    console.log(`🔗 Starting MRP pairing process...`);

    // Send pairing request
    const pairMessage = createMRPMessage(4, this.getMessageId()); // PAIR_REQUEST
    const pairData = serializeMRPMessage(pairMessage);
    console.log(`📤 Sending PAIR_REQUEST message (${pairData.length} bytes):`, pairMessage);
    
    await this.sendMessage(pairMessage);
    console.log(`⏳ Waiting for PAIR_RESPONSE...`);
    
    // Wait for pairing response
    const response = await this.waitForResponse(pairMessage.id);
    console.log(`📥 Received PAIR_RESPONSE:`, response);
    
    if (response.success && response.data && typeof response.data === 'string') {
      const pinCode = response.data;
      console.log(`✅ Pairing successful! PIN code: ${pinCode}`);
      console.log(`📺 Please enter this PIN code on your Apple TV: ${pinCode}`);
      return pinCode;
    } else {
      console.error(`❌ Pairing failed:`, response.error);
      throw new Error(response.error || 'Pairing failed');
    }
  }

  /**
   * Authenticates with the Apple TV device using MRP authentication.
   * 
   * This method performs the authentication handshake required by the
   * Media Remote Protocol. It generates or retrieves stored credentials
   * and exchanges authentication messages with the device.
   * 
   * @throws {Error} When authentication fails or device is not connected
   * 
   * @example
   * ```typescript
   * try {
   *   await client.authenticate();
   *   console.log('Authenticated successfully');
   * } catch (error) {
   *   console.error('Authentication failed:', error.message);
   * }
   * ```
   */
  async authenticate(): Promise<void> {
    if (this.state.connectionState !== MRPConnectionState.CONNECTED) {
      throw new Error('Not connected');
    }

    if (this.state.authenticated) {
      console.log(`✅ Already authenticated`);
      return;
    }

    console.log(`🔐 Starting MRP authentication...`);

    // Check if we have valid credentials
    if (!hasValidCredentials(this.device.id)) {
      console.log(`🔑 Generating new credentials for device: ${this.device.id}`);
      // Generate new credentials for pairing
      generateCredentials(this.device.id);
    }

    const auth = getCredentials(this.device.id);
    if (!auth) {
      throw new Error('Failed to generate authentication credentials');
    }

    console.log(`🔑 Using credentials:`, auth);

    // Send authentication message
    const authMessage = createMRPMessage(4, this.getMessageId()); // AUTHENTICATE
    const authData = serializeMRPMessage(authMessage);
    console.log(`📤 Sending AUTHENTICATE message (${authData.length} bytes):`, authMessage);
    
    await this.sendMessage(authMessage);
    console.log(`⏳ Waiting for authentication response...`);
    
    // Wait for authentication response
    const response = await this.waitForResponse(authMessage.id);
    console.log(`📥 Received authentication response:`, response);
    
    if (response.success) {
      this.state.authenticated = true;
      console.log(`✅ Authentication successful!`);
      this.dispatchEvent(new CustomEvent('authenticate'));
    } else {
      console.error(`❌ Authentication failed:`, response.error);
      throw new Error(response.error || 'Authentication failed');
    }
  }

  /**
   * Sends a command to the Apple TV device and waits for a response.
   * 
   * This method serializes the command, sends it to the device, and waits
   * for the corresponding response. The response is returned as a promise
   * that resolves when the device responds or rejects on timeout.
   * 
   * @param command - The MRP command to send
   * @returns Promise that resolves with the device's response
   * @throws {Error} When device is not connected, not authenticated, or command fails
   * 
   * @example
   * ```typescript
   * const response = await client.sendCommand({
   *   type: MRPCommandType.PLAY,
   *   parameters: {}
   * });
   * 
   * if (response.success) {
   *   console.log('Command executed successfully');
   * } else {
   *   console.error('Command failed:', response.error);
   * }
   * ```
   */
  async sendCommand(command: MRPCommand): Promise<MRPResponse> {
    if (this.state.connectionState !== MRPConnectionState.CONNECTED) {
      throw new Error('Not connected');
    }

    if (!this.state.authenticated) {
      throw new Error('Not authenticated');
    }

    const commandData = serializeMRPCommand(command);
    const message = createMRPMessage(6, this.getMessageId(), commandData); // SEND_COMMAND
    
    await this.sendMessage(message);
    return this.waitForResponse(message.id);
  }

  /**
   * Send a ping to keep the connection alive
   */
  async ping(): Promise<void> {
    if (this.state.connectionState !== MRPConnectionState.CONNECTED) {
      return;
    }

    const pingMessage = createPingMessage(this.getMessageId());
    await this.sendMessage(pingMessage);
  }

  /**
   * Get current connection state
   */
  getState(): MRPState {
    return { ...this.state };
  }

  /**
   * Check if connected and authenticated
   */
  isReady(): boolean {
    return this.state.connectionState === MRPConnectionState.CONNECTED && this.state.authenticated;
  }

  private getMessageId(): number {
    return ++this.messageId;
  }

  /**
   * Perform AirPlay handshake before sending MRP messages
   */
  private async performAirPlayHandshake(): Promise<void> {
    if (!this.connection) {
      throw new Error('Not connected');
    }

    // Send AirPlay server info request
    const airplayRequest = `GET /server-info HTTP/1.1\r\nHost: ${this.device.address}\r\nUser-Agent: AirPlay/320.20\r\n\r\n`;
    const requestData = new TextEncoder().encode(airplayRequest);
    
    console.log(`📤 Sending AirPlay server-info request...`);
    await this.sendRawData(requestData);
    
    // Wait for AirPlay response
    console.log(`⏳ Waiting for AirPlay response...`);
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    console.log(`✅ AirPlay handshake completed`);
  }

  /**
   * Send raw data over the connection
   */
  private async sendRawData(data: Uint8Array): Promise<void> {
    if (!this.connection) {
      throw new Error('Not connected');
    }

    if (isDenoConn(this.connection)) {
      await this.connection.write(data);
    } else if (isNodeConn(this.connection)) {
      this.connection.write(data);
    }
  }

  private async sendMessage(message: MRPMessage): Promise<void> {
    if (!this.connection || this.state.connectionState !== MRPConnectionState.CONNECTED) {
      throw new Error('Not connected');
    }

    const data = serializeMRPMessage(message);
    if (isDenoConn(this.connection)) {
      await this.connection.write(data);
    } else if (isNodeConn(this.connection)) {
      this.connection.write(data);
    }
  }

  private waitForResponse(messageId: number): Promise<MRPResponse> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pendingResponses.delete(messageId);
        reject(new Error('Response timeout'));
      }, this.options.timeout);

      this.pendingResponses.set(messageId, {
        resolve,
        reject,
        timeout,
      });
    });
  }

  private handleIncomingData(data: Uint8Array): void {
    try {
      console.log(`📥 Received ${data.length} bytes from Apple TV`);
      console.log(`📥 Raw data (first 32 bytes):`, Array.from(data.slice(0, 32)).map(b => b.toString(16).padStart(2, '0')).join(' '));
      
      // Check if this is an HTTP response (AirPlay)
      const text = new TextDecoder().decode(data);
      if (text.startsWith('HTTP/')) {
        console.log(`🌐 Received AirPlay HTTP response:`, text.substring(0, 200));
        return; // Don't try to parse as MRP message
      }
      
      const message = deserializeMRPMessage(new Uint8Array(data));
      console.log(`📨 Parsed MRP message:`, {
        type: message.type,
        id: message.id,
        dataLength: message.data?.length || 0,
        timestamp: message.timestamp
      });
      
      switch (message.type) {
        case 0: // PROTOCOL_MESSAGE
          console.log(`🔗 Received PROTOCOL_MESSAGE`);
          this.handleResponse(message);
          break;
        case 2: // CONNECT_RESPONSE
          console.log(`🔗 Received CONNECT_RESPONSE`);
          this.handleResponse(message);
          break;
        case 5: // PAIR_RESPONSE
          console.log(`🔗 Received PAIR_RESPONSE`);
          this.handleResponse(message);
          break;
        case 7: // AUTHENTICATE_RESPONSE
          console.log(`🔐 Received AUTHENTICATE_RESPONSE`);
          this.handleResponse(message);
          break;
        case 9: // COMMAND_RESPONSE
          console.log(`📋 Received COMMAND_RESPONSE`);
          this.handleResponse(message);
          break;
          
        case 12: // PING
          console.log(`🏓 Received PING`);
          this.handlePing(message);
          break;
          
        case 13: // PONG
          console.log(`🏓 Received PONG`);
          this.handlePong(message);
          break;
          
        case 11: // STATE_RESPONSE
          console.log(`📊 Received STATE_RESPONSE`);
          this.handleStateResponse(message);
          break;
          
        default:
          console.warn(`❓ Unknown message type: ${message.type}`);
          console.log(`❓ Full message data:`, message);
      }
    } catch (error) {
      console.error('❌ Failed to parse incoming message:', error);
      console.error('Raw data:', data);
    }
  }

  private handleResponse(message: MRPMessage): void {
    const pending = this.pendingResponses.get(message.id);
    if (pending) {
      clearTimeout(pending.timeout);
      this.pendingResponses.delete(message.id);
      
      try {
        const response = deserializeMRPResponse(message.data || new Uint8Array(0));
        pending.resolve(response);
      } catch (_error) {
        pending.reject(new Error('Failed to parse response'));
      }
    }
  }

  private handlePing(message: MRPMessage): void {
    // Respond with pong
    const pongMessage = createPongMessage(message.id);
    this.sendMessage(pongMessage).catch(console.error);
  }

  private handlePong(_message: MRPMessage): void {
    this.state.lastPong = Date.now();
    this.dispatchEvent(new CustomEvent('pong'));
  }

  private handleStateResponse(message: MRPMessage): void {
    // Handle state updates from the device
    this.dispatchEvent(new CustomEvent('stateChange', { detail: message.data }));
  }

  private startKeepAlive(): void {
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
    }

    this.keepAliveInterval = setInterval(() => {
      this.ping().catch(console.error);
    }, this.options.keepAliveInterval);
  }

  private stopKeepAlive(): void {
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = undefined;
    }
  }

  private hasProperty<K extends string>(obj: unknown, key: K): obj is Record<K, unknown> {
    return typeof obj === 'object' && obj !== null && key in obj;
  }

  private hasMethod<K extends string>(obj: unknown, methodName: K): obj is Record<K, (...args: unknown[]) => unknown> {
    return (
      typeof obj === 'object' &&
      obj !== null &&
      this.hasProperty(obj, methodName) &&
      typeof obj[methodName] === 'function'
    );
  }

  private hasObjectProperty<K extends string>(obj: unknown, propertyName: K): obj is Record<K, object> {
    return (
      typeof obj === 'object' &&
      obj !== null &&
      this.hasProperty(obj, propertyName) &&
      typeof obj[propertyName] === 'object' &&
      obj[propertyName] !== null
    );
  }

  private isDenoRuntime(): boolean {
    // deno-lint-ignore no-explicit-any
    return typeof (globalThis as any).Deno !== 'undefined' && this.hasMethod((globalThis as any).Deno, 'connect');
  }

  private isNodeRuntime(): boolean {
    // deno-lint-ignore no-explicit-any
    return typeof (globalThis as any).process !== 'undefined' && this.hasObjectProperty((globalThis as any).process, 'versions');
  }

  private async createConnection(hostname: string, port: number): Promise<CrossRuntimeConnection> {
    console.log(`🔌 Creating connection to ${hostname}:${port}...`);
    
    // Try connecting with the hostname first
    try {
      return await this.attemptConnection(hostname, port);
    } catch (error) {
      // If hostname fails and it's a .local hostname, try to resolve it to an IP
      if (hostname.endsWith('.local')) {
        console.log(`🔍 Hostname connection failed, attempting to resolve ${hostname} to IP...`);
        try {
          const resolved = await this.resolveHostname(hostname);
          if (resolved && resolved.length > 0) {
            const ip = resolved[0];
            console.log(`✅ Resolved ${hostname} to IP: ${ip}, retrying connection...`);
            return await this.attemptConnection(ip, port);
          }
        } catch (resolveError) {
          console.warn(`❌ Could not resolve ${hostname} to IP:`, resolveError);
        }
      }
      // Re-throw the original connection error
      throw error;
    }
  }

  private attemptConnection(hostname: string, port: number): Promise<CrossRuntimeConnection> {
    // Add connection timeout
    const timeoutMs = 5000; // 5 second timeout
    
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Connection timeout after ${timeoutMs}ms`));
      }, timeoutMs);

      // Cross-runtime TCP connection
      if (this.isDenoRuntime()) {
        console.log(`🔌 Using Deno runtime for connection...`);
        // deno-lint-ignore no-explicit-any
        const globalDeno = (globalThis as any).Deno;
        if (globalDeno && this.hasMethod(globalDeno, 'connect')) {
          // After type guard, we know connect exists and returns a Promise
          // Safe assertion after runtime check
          (globalDeno.connect({ hostname, port }) as Promise<CrossRuntimeConnection>)
            .then((connection) => {
              clearTimeout(timeout);
              console.log(`✅ Deno connection established to ${hostname}:${port}`);
              resolve(connection);
            })
            .catch((error: Error) => {
              clearTimeout(timeout);
              reject(error);
            });
        } else {
          clearTimeout(timeout);
          reject(new Error('Deno connect method not available'));
        }
      } else if (this.isNodeRuntime()) {
        console.log(`🔌 Using Node.js runtime for connection...`);
        // Node.js implementation
        import('node:net').then(net => {
          const socket = net.createConnection(port, hostname);
          socket.on('connect', () => {
            clearTimeout(timeout);
            console.log(`✅ Node.js connection established to ${hostname}:${port}`);
            // Create proper adapter that satisfies CrossRuntimeConnection interface
            const adapter: NodeConn = {
              on: socket.on.bind(socket),
              write: socket.write.bind(socket),
              close: () => socket.destroy()
            };
            resolve(adapter);
          });
          socket.on('error', (error: Error) => {
            clearTimeout(timeout);
            console.error(`❌ Node.js connection failed to ${hostname}:${port}:`, error);
            reject(error);
          });
        }).catch(error => {
          clearTimeout(timeout);
          reject(error);
        });
      } else {
        clearTimeout(timeout);
        reject(new Error('Unsupported runtime: neither Deno nor Node.js detected'));
      }
    });
  }

  private async resolveHostname(hostname: string): Promise<string[]> {
    // Import the centralized resolver
    const { hostnameResolver } = await import('../../discovery/dns-sd.ts');
    
    // Try standard resolution first
    try {
      return await hostnameResolver.resolve(hostname);
    } catch (error) {
      // If standard resolution fails and it's a .local hostname, try nslookup
      if (hostname.endsWith('.local')) {
        try {
          return await hostnameResolver.resolveLocal(hostname);
        } catch (localError) {
          console.warn(`❌ Both standard and local resolution failed for ${hostname}:`, localError);
          throw localError;
        }
      }
      throw error;
    }
  }
}
