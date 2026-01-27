/**
 * ---------------------------
 * Tournament Lobby Scene
 * ---------------------------
 * - Shows waiting players
 * - 20 second countdown
 * - Transitions to game room
 */

import Phaser from "phaser";
import { Room, Client } from "colyseus.js";
import { BACKEND_URL } from "../backend";

export class LobbyScene extends Phaser.Scene {
  room: Room;
  userId: string;
  playersText: Phaser.GameObjects.Text;
  countdownText: Phaser.GameObjects.Text;
  statusText: Phaser.GameObjects.Text;
  playersList: string[] = [];
  countdown: number = 20;
  countdownTimer: Phaser.Time.TimerEvent;

  constructor() {
    super({ key: "lobby" });
  }

  init(data: { userId?: string }) {
    this.userId = data.userId || "Anonymous";
    console.log("Lobby scene initialized with userId:", this.userId);
  }

  async create() {
    // Set background
    this.cameras.main.setBackgroundColor(0x2c3e50);

    // Title
    this.add.text(400, 50, "Tournament Lobby", {
      fontSize: "32px",
      color: "#ffffff",
      fontFamily: "Arial"
    }).setOrigin(0.5);

    // Status text
    this.statusText = this.add.text(400, 120, "Connecting to lobby...", {
      fontSize: "18px",
      color: "#ecf0f1",
      fontFamily: "Arial"
    }).setOrigin(0.5);

    // Players list
    this.add.text(400, 180, "Players in Lobby:", {
      fontSize: "24px",
      color: "#e74c3c",
      fontFamily: "Arial"
    }).setOrigin(0.5);

    this.playersText = this.add.text(400, 220, "", {
      fontSize: "16px",
      color: "#ffffff",
      fontFamily: "Arial",
      align: "center"
    }).setOrigin(0.5);

    // Countdown
    this.countdownText = this.add.text(400, 400, "", {
      fontSize: "28px",
      color: "#f39c12",
      fontFamily: "Arial"
    }).setOrigin(0.5);

    // Instructions
    this.add.text(400, 500, "Game will start when countdown reaches 0", {
      fontSize: "16px",
      color: "#95a5a6",
      fontFamily: "Arial"
    }).setOrigin(0.5);

    // Connect to lobby
    await this.connectToLobby();
  }

  async connectToLobby() {
    const client = new Client(BACKEND_URL);

    try {
      this.room = await client.joinOrCreate("tournamentLobby", { 
        userId: this.userId, 
        t_id: "WM26" 
      });

      console.log("Connected to lobby:", this.room.roomId);
      this.statusText.setText("Connected to lobby!");

      // Listen for client updates
      this.room.onStateChange((state) => {
        this.updatePlayersList();
      });

      // Listen for new clients joining
      this.room.onMessage("playerJoined", (message) => {
        console.log("Player joined:", message);
        this.updatePlayersList();
      });

      // Listen for clients leaving
      this.room.onMessage("playerLeft", (message) => {
        console.log("Player left:", message);
        this.updatePlayersList();
      });

      // Listen for countdown updates
      this.room.onMessage("countdownUpdate", (message) => {
        this.countdown = message.countdown;
        this.updateCountdown();
      });

      // Listen for game start
      this.room.onMessage("gameStarting", async (message) => {
        console.log("Game starting, joining room:", message.roomId);
        
        try {
          // Leave lobby
          await this.room.leave();
          
          // Join game room
          const gameRoom = await client.joinById(message.roomId, {
            userName: this.userId,
          });

          // Transition to Part1Scene with the game room
          this.scene.start("part1", { 
            userId: this.userId, 
            room: gameRoom 
          });
        } catch (error) {
          console.error("Failed to join game room:", error);
          this.statusText.setText("Failed to join game room");
        }
      });

      // Listen for registration check failure
      this.room.onMessage("registrationRequired", (message) => {
        this.statusText.setText("You must be registered for this tournament!");
        this.add.text(400, 350, "Please register first before joining", {
          fontSize: "18px",
          color: "#e74c3c",
          fontFamily: "Arial"
        }).setOrigin(0.5);
      });

      // Start updating players list
      this.updatePlayersList();

    } catch (error) {
      console.error("Failed to connect to lobby:", error);
      this.statusText.setText("Failed to connect to lobby");
    }
  }

  updatePlayersList() {
    if (!this.room) return;

    // Get current clients from room
    const clients = Array.from(this.room.state?.clients || new Map());
    this.playersList = clients.map(([sessionId, client]: [string, any]) => 
      client.userId || sessionId
    );

    // Update display
    if (this.playersList.length === 0) {
      this.playersText.setText("Waiting for players...");
    } else {
      this.playersText.setText(
        `${this.playersList.length} player(s):\n` + 
        this.playersList.join("\n")
      );
    }
  }

  updateCountdown() {
    if (this.countdown > 0) {
      this.countdownText.setText(`Game starts in: ${this.countdown}s`);
    } else {
      this.countdownText.setText("Starting game...");
    }
  }


}