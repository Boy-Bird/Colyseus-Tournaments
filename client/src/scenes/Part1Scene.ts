/**
 * ---------------------------
 * Phaser + Colyseus - Part 1.
 * ---------------------------
 * - Connecting with the room
 * - Sending inputs at the user's framerate
 * - Update each player's positions WITHOUT interpolation
 */

import Phaser from "phaser";
import { Room, Client, getStateCallbacks } from "colyseus.js";
import { BACKEND_URL } from "../backend";

// Import the state type from server-side code
import type { MyRoomState } from "../../../server/src/rooms/Part1Room";

export class Part1Scene extends Phaser.Scene {
  room: Room<MyRoomState>;
  playerEntities: { [sessionId: string]: any } = {};
  isConnectedToGameRoom: boolean = false;

  debugFPS: Phaser.GameObjects.Text;
  userId: string;
  cursorKeys: Phaser.Types.Input.Keyboard.CursorKeys;

  inputPayload = {
    left: false,
    right: false,
    up: false,
    down: false,
  };

  constructor() {
    super({ key: "part1" });
  }

  init(data: { userId?: string; room?: Room<MyRoomState> }) {
    this.userId = data.userId || "Anonymous";
    if (data.room) {
      this.room = data.room;
      this.isConnectedToGameRoom = true;
    }
    console.log("in part1", data);
  }

  async create() {
    this.cursorKeys = this.input.keyboard.createCursorKeys();
    this.debugFPS = this.add.text(4, 4, "", { color: "#ff0000" });

    // Add 'W' key for winner selection
    const wKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
    wKey.on('down', () => {
      if (this.room && this.isConnectedToGameRoom) {
        this.room.send("selectWinner", { key: "w" });
      }
    });

    // If we already have a room from lobby, set it up directly
    if (this.room && this.isConnectedToGameRoom) {
      this.setupRoomCallbacks();
      
      // Handle room disconnection
      this.room.onLeave((code) => {
        console.log("Left room with code:", code);
        this.isConnectedToGameRoom = false;
      });

      this.room.onError((code, message) => {
        console.error("Room error:", code, message);
        this.isConnectedToGameRoom = false;
      });
    } else {
      // Fallback to old connection method if no room provided
      await this.connect();
    }

    this.cameras.main.setBounds(0, 0, 800, 600);

    // Add instructions text
    this.add.text(10, 30, "Press 'W' to select a random winner!", {
      fontSize: '16px',
      color: '#ffffff',
      backgroundColor: '#000000',
      padding: { x: 10, y: 5 }
    });
  }

  setupRoomCallbacks() {
    const $ = getStateCallbacks(this.room);

    // Handle winner announcement
    this.room.onMessage("winner", (message) => {
      console.log("Winner announced:", message);
      
      // Display winner message on screen
      const winnerText = this.add.text(400, 300, message.message, {
        fontSize: '32px',
        color: '#ffff00',
        backgroundColor: '#000000',
        padding: { x: 20, y: 10 }
      }).setOrigin(0.5);

      // Make the text fade out after 5 seconds
      this.tweens.add({
        targets: winnerText,
        alpha: 0,
        duration: 5000,
        onComplete: () => {
          winnerText.destroy();
        }
      });
    });

    // Handle game end - transition to GameEndScene
    this.room.onMessage("gameEnd", (message) => {
      console.log("Game ended, transitioning to GameEndScene:", message);
      
      // Leave the room
      if (this.room) {
        this.room.leave();
      }
      
      // Transition to GameEndScene with winner name
      this.scene.start("gameEnd", { winnerName: message.winnerName });
    });

    $(this.room.state).players.onAdd((player, sessionId) => {
      const entity = this.physics.add.image(player.x, player.y, "ship_0001");
      const userName = this.add.text(player.x, player.y + 100, `${player.name}`).setOrigin(0.5);

      this.playerEntities[sessionId] = { entity: entity, userName: userName };

      // listening for server updates
      $(player).onChange(() => {
        //
        // update local position immediately
        // (WE WILL CHANGE THIS ON PART 2)
        //
        entity.x = player.x;
        entity.y = player.y;
        userName.x = player.x;
        userName.y = player.y + 50;
      });
    });

    // remove local reference when entity is removed from the server
    $(this.room.state).players.onRemove((player, sessionId) => {
      const entity = this.playerEntities[sessionId].entity;
      const userName = this.playerEntities[sessionId].userName;
      if (entity) {
        entity.destroy();
        delete this.playerEntities[sessionId];
      }
      if (userName) {
        userName.destroy();
      }
    });
  }

  async connect() {
    // add connection status text
    const connectionStatusText = this.add
      .text(0, 0, "Trying to connect with the server...")
      .setStyle({ color: "#ff0000" })
      .setPadding(4);

    const client = new Client(BACKEND_URL);

    try {
      this.room = await client.joinOrCreate("tournamentLobby", { userId: this.userId, t_id: "WM26" });
      console.log("in lobby", this.room.roomId);
      // Listen for room assignment from tournament lobby
      this.room.onMessage("waitingForPlayers", async (message) => {
        console.log("Received room assignment:", message);

        // Update connection status
        connectionStatusText.text = "Joining tournament room...";
        this.isConnectedToGameRoom = false;

        try {
          // Leave the lobby room
          await this.room.leave();

          // Join the assigned tournament room by its actual Colyseus room ID
          this.room = await client.joinById(message.roomId, {
            userName: this.userId,
          });

          console.log("Successfully joined game room:", message.roomId);
          console.log("Room Id:", this.room.roomId);
          connectionStatusText.destroy();
          this.isConnectedToGameRoom = true;

          // Setup room callbacks for the tournament room
          this.setupRoomCallbacks();

          // Handle room disconnection
          this.room.onLeave((code) => {
            console.log("Left room with code:", code);
            this.isConnectedToGameRoom = false;
          });

          this.room.onError((code, message) => {
            console.error("Room error:", code, message);
            this.isConnectedToGameRoom = false;
          });
        } catch (error) {
          console.error("Failed to join tournament room:", error);
          connectionStatusText.text = "Failed to join tournament room.";
          this.isConnectedToGameRoom = false;
        }
      });

      // connection successful!
      connectionStatusText.text = "Connected to lobby, waiting for room assignment...";
    } catch (e) {
      // couldn't connect
      connectionStatusText.text = "Could not connect with the server.";
    }
  }

  update(time: number, delta: number): void {
    // skip loop if not connected with room yet or not connected to game room
    if (!this.room || !this.isConnectedToGameRoom) {
      return;
    }

    // send input to the server
    this.inputPayload.left = this.cursorKeys.left.isDown;
    this.inputPayload.right = this.cursorKeys.right.isDown;
    this.inputPayload.up = this.cursorKeys.up.isDown;
    this.inputPayload.down = this.cursorKeys.down.isDown;
    
    try {
      this.room.send(0, this.inputPayload);
    } catch (error) {
      console.warn("Failed to send input:", error);
      this.isConnectedToGameRoom = false;
    }

    this.debugFPS.text = `Frame rate: ${this.game.loop.actualFps}`;
  }
}
