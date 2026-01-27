/**
 * ---------------------------
 * Phaser + Colyseus - Part 4.
 * ---------------------------
 * - Connecting with the room
 * - Sending inputs at the user's framerate
 * - Update other player's positions WITH interpolation (for other players)
 * - Client-predicted input for local (current) player
 * - Fixed tickrate on both client and server
 */

import Phaser from "phaser";
import { Room, Client, getStateCallbacks } from "colyseus.js";
import { BACKEND_URL } from "../backend";

// Import the state type from server-side code
import type { MyRoomState } from "../../../server/src/rooms/Part4Room";

export class Part4Scene extends Phaser.Scene {
  room: Room<MyRoomState>;
  tournamentGameRoom: Room;
  userId: string;
  
  // UI elements
  waitingText: Phaser.GameObjects.Text;
  playerCountText: Phaser.GameObjects.Text;
  bracketInfoText: Phaser.GameObjects.Text;
  roomIdText: Phaser.GameObjects.Text;

  currentPlayer: Phaser.Types.Physics.Arcade.ImageWithDynamicBody;
  playerEntities: { [sessionId: string]: Phaser.Types.Physics.Arcade.ImageWithDynamicBody } = {};

  debugFPS: Phaser.GameObjects.Text;

  localRef: Phaser.GameObjects.Rectangle;
  remoteRef: Phaser.GameObjects.Rectangle;

  cursorKeys: Phaser.Types.Input.Keyboard.CursorKeys;

  inputPayload = {
    left: false,
    right: false,
    up: false,
    down: false,
    tick: undefined,
  };

  elapsedTime = 0;
  fixedTimeStep = 1000 / 60;

  currentTick: number = 0;

  constructor() {
    super({ key: "part4" });
  }

  init(data: { userId?: string }) {
    this.userId = data.userId || "Anonymous";
    console.log("in part4", data);
  }

  async create() {
    this.cursorKeys = this.input.keyboard.createCursorKeys();
    this.debugFPS = this.add.text(4, 4, "", { color: "#ff0000" });

    // connect with the room
    await this.connect();

    // const $ = getStateCallbacks(this.room);

    // $(this.room.state).players.onAdd((player, sessionId) => {
    //   const entity = this.physics.add.image(player.x, player.y, "ship_0001");
    //   this.playerEntities[sessionId] = entity;

    //   // is current player
    //   if (sessionId === this.room.sessionId) {
    //     this.currentPlayer = entity;

    //     this.localRef = this.add.rectangle(0, 0, entity.width, entity.height);
    //     this.localRef.setStrokeStyle(1, 0x00ff00);

    //     this.remoteRef = this.add.rectangle(0, 0, entity.width, entity.height);
    //     this.remoteRef.setStrokeStyle(1, 0xff0000);

    //     $(player).onChange(() => {
    //       this.remoteRef.x = player.x;
    //       this.remoteRef.y = player.y;
    //     });
    //   } else {
    //     // listening for server updates
    //     $(player).onChange(() => {
    //       //
    //       // we're going to LERP the positions during the render loop.
    //       //
    //       entity.setData("serverX", player.x);
    //       entity.setData("serverY", player.y);
    //     });
    //   }
    // });

    // // remove local reference when entity is removed from the server
    // $(this.room.state).players.onRemove((player, sessionId) => {
    //   const entity = this.playerEntities[sessionId];
    //   if (entity) {
    //     entity.destroy();
    //     delete this.playerEntities[sessionId];
    //   }
    // });

    // this.cameras.main.startFollow(this.ship, true, 0.2, 0.2);
    // this.cameras.main.setZoom(1);
    this.cameras.main.setBounds(0, 0, 800, 600);
  }

  async connect() {
    // add connection status text
    const connectionStatusText = this.add
      .text(0, 0, "Trying to connect with the server...")
      .setStyle({ color: "#ff0000" })
      .setPadding(4);

    const client = new Client(BACKEND_URL);

    try {
      this.room = await client.joinOrCreate("tournamentLobby", { 
        t_id: "Tournament1",
        userId: this.userId 
      });

      // Listen for waitingForPlayers message
      this.room.onMessage("waitingForPlayers", (message) => {
        console.log("[Part4 Scene] Received waitingForPlayers message:", message);
        this.handleWaitingForPlayers(message);
      });

      // connection successful!
      connectionStatusText.destroy();
    } catch (e) {
      // couldn't connect
      connectionStatusText.text = "Could not connect with the server.";
    }
  }

  handleWaitingForPlayers(data: { sessionId: string, roomId: string }) {
    console.log("Tournament game room data:", data);
    
    // Clear existing game elements and show waiting screen
    this.showWaitingScreen(data);
    
    // Join the tournament game room
    this.joinTournamentGameRoom(data.roomId);
  }

  showWaitingScreen(data: { sessionId: string, roomId: string }) {
    // Clear the canvas
    this.children.removeAll();
    
    // Set background
    this.cameras.main.setBackgroundColor(0x001122);
    
    // Title
    this.add.text(400, 50, "TOURNAMENT MATCH", { 
      color: "#ffffff", 
      fontSize: "32px",
      fontFamily: "Arial"
    }).setOrigin(0.5);
    
    // Room info
    this.roomIdText = this.add.text(400, 120, `Room: ${data.roomId}`, { 
      color: "#00ff00", 
      fontSize: "20px",
      fontFamily: "Arial"
    }).setOrigin(0.5);
    
    // Waiting message
    this.waitingText = this.add.text(400, 200, "Waiting for opponent...", { 
      color: "#ffff00", 
      fontSize: "24px",
      fontFamily: "Arial"
    }).setOrigin(0.5);
    
    // Player count
    this.playerCountText = this.add.text(400, 250, "Players: 1/2", { 
      color: "#ffffff", 
      fontSize: "18px",
      fontFamily: "Arial"
    }).setOrigin(0.5);
    
    // Tournament bracket info
    this.bracketInfoText = this.add.text(400, 320, this.getBracketInfo(), { 
      color: "#cccccc", 
      fontSize: "16px",
      fontFamily: "Arial",
      align: "center"
    }).setOrigin(0.5);
    
    // Add animated dots to waiting text
    this.animateWaitingText();
  }

  getBracketInfo(): string {
    // This would ideally come from server data, but for now we'll show basic info
    return `🏆 TOURNAMENT BRACKET 🏆\n\n` +
           `Round: 1\n` +
           `Match Type: 1v1\n` +
           `Max Players per Room: 2\n\n` +
           `Winner advances to next round\n` +
           `Good luck!`;
  }

  animateWaitingText() {
    let dots = 0;
    this.time.addEvent({
      delay: 500,
      callback: () => {
        dots = (dots + 1) % 4;
        const dotString = '.'.repeat(dots);
        this.waitingText.setText(`Waiting for opponent${dotString}`);
      },
      loop: true
    });
  }

  async joinTournamentGameRoom(roomId: string) {
    try {
      const client = new Client(BACKEND_URL);
      
      // Join the specific tournament game room
      this.tournamentGameRoom = await client.joinOrCreate("tournamentGameRoom", { 
        roomId: roomId,
        userId: this.userId 
      });

      console.log("Joined tournament game room:", roomId);
      
      // Listen for player join/leave events
      // this.tournamentGameRoom.onStateChange((state) => {
      //   console.log("Tournament room state changed:", state);
      //   this.updatePlayerCount(state);
      // });
      

      this.tournamentGameRoom.onMessage("newplayerJoined", (playerCount) => {
        this.updatePlayerCount(playerCount);
      })

      // Listen for game start
      this.tournamentGameRoom.onMessage("gameStart", () => {
        console.log("Tournament game starting!");
        this.startTournamentGame();
      });

      // Listen for opponent joined
      this.tournamentGameRoom.onMessage("playerJoined", (data) => {
        console.log("Player joined:", data);
        this.waitingText.setText("Opponent found! Starting game...");
      });

    } catch (error) {
      console.error("Failed to join tournament game room:", error);
      this.waitingText.setText("Failed to join tournament room");
      this.waitingText.setColor("#ff0000");
    }
  }

  updatePlayerCount(playerCount: any) {
    // Update player count based on room state
    // const playerCount = state.players ? Object.keys(state.players).length : 1;
    this.playerCountText.setText(`Players: ${playerCount}/2`);
    
    if (playerCount === 2) {
      this.waitingText.setText("Match ready! Starting game...");
      this.waitingText.setColor("#00ff00");
    }
  }

  startTournamentGame() {
    // Clear waiting screen and start the actual game
    this.children.removeAll();
    this.cameras.main.setBackgroundColor(0x000000);
    
    // Initialize the actual game (reuse existing game logic)
    this.initializeGame();
  }

  initializeGame() {
    // Reuse the existing game initialization logic
    this.cursorKeys = this.input.keyboard.createCursorKeys();
    this.debugFPS = this.add.text(4, 4, "", { color: "#ff0000" });

    // Set up the existing game logic with tournament room instead of lobby room
    const $ = getStateCallbacks(this.tournamentGameRoom);

    $(this.tournamentGameRoom.state).players.onAdd((player, sessionId) => {
      const entity = this.physics.add.image(player.x, player.y, "ship_0001");
      this.playerEntities[sessionId] = entity;

      if (sessionId === this.tournamentGameRoom.sessionId) {
        this.currentPlayer = entity;
        this.localRef = this.add.rectangle(0, 0, entity.width, entity.height);
        this.localRef.setStrokeStyle(1, 0x00ff00);
        this.remoteRef = this.add.rectangle(0, 0, entity.width, entity.height);
        this.remoteRef.setStrokeStyle(1, 0xff0000);

        $(player).onChange(() => {
          this.remoteRef.x = player.x;
          this.remoteRef.y = player.y;
        });
      } else {
        $(player).onChange(() => {
          entity.setData("serverX", player.x);
          entity.setData("serverY", player.y);
        });
      }
    });

    $(this.tournamentGameRoom.state).players.onRemove((player, sessionId) => {
      const entity = this.playerEntities[sessionId];
      if (entity) {
        entity.destroy();
        delete this.playerEntities[sessionId];
      }
    });

    this.cameras.main.setBounds(0, 0, 800, 600);
  }

  update(time: number, delta: number): void {
    // skip loop if not connected yet.
    if (!this.currentPlayer) {
      return;
    }

    this.elapsedTime += delta;
    while (this.elapsedTime >= this.fixedTimeStep) {
      this.elapsedTime -= this.fixedTimeStep;
      this.fixedTick(time, this.fixedTimeStep);
    }

    this.debugFPS.text = `Frame rate: ${this.game.loop.actualFps}`;
  }

  fixedTick(time, delta) {
    this.currentTick++;

    // const currentPlayerRemote = this.room.state.players.get(this.room.sessionId);
    // const ticksBehind = this.currentTick - currentPlayerRemote.tick;
    // console.log({ ticksBehind });

    const velocity = 2;
    this.inputPayload.left = this.cursorKeys.left.isDown;
    this.inputPayload.right = this.cursorKeys.right.isDown;
    this.inputPayload.up = this.cursorKeys.up.isDown;
    this.inputPayload.down = this.cursorKeys.down.isDown;
    this.inputPayload.tick = this.currentTick;
    this.room.send(0, this.inputPayload);

    if (this.inputPayload.left) {
      this.currentPlayer.x -= velocity;
    } else if (this.inputPayload.right) {
      this.currentPlayer.x += velocity;
    }

    if (this.inputPayload.up) {
      this.currentPlayer.y -= velocity;
    } else if (this.inputPayload.down) {
      this.currentPlayer.y += velocity;
    }

    this.localRef.x = this.currentPlayer.x;
    this.localRef.y = this.currentPlayer.y;

    for (let sessionId in this.playerEntities) {
      // interpolate all player entities
      // (except the current player)
      if (sessionId === this.room.sessionId) {
        continue;
      }

      const entity = this.playerEntities[sessionId];
      const { serverX, serverY } = entity.data.values;

      entity.x = Phaser.Math.Linear(entity.x, serverX, 0.2);
      entity.y = Phaser.Math.Linear(entity.y, serverY, 0.2);
    }
  }
}
