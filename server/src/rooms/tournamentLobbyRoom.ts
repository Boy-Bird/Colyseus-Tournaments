import { Room, matchMaker, Client } from "colyseus";
import { Events } from "../events";
import { tournamentSingletonClass } from "../tournamentHandler";
import { Schema, MapSchema, type } from "@colyseus/schema";
import axios from "axios";

export class LobbyClient extends Schema {
  @type("string") userId: string;
  @type("string") sessionId: string;
  @type("number") joinedAt: number;
}

export class LobbyState extends Schema {
  @type({ map: LobbyClient }) clients = new MapSchema<LobbyClient>();
  @type("number") countdown: number = 30;
  @type("string") phase: string = "waiting";
}

export class TournamentLobbyRoom extends Room<LobbyState> {
  availablePlayers: any[] = [];
  playersInGame: { [key: string]: any } = {};
  maxWaitingTime = 15 * 1000;
  registeredPlayers: any;
  maxWaitingTimeForPriority?: number = 10 * 1000;
  numClientsToMatch = 0;
  allowUnmatchedGroups: boolean = true;
  evaluateGroupsInterval = 1000;
  roomToCreate = "part1_room";
  playerCount: number = 0;
  playerBidsRecieved: number = 0;
  eventHandler: Events;
  activePlayerIndex: number = 0;
  userName: string;
  tournamentHandler: tournamentSingletonClass;
  tournamentStartTime: any;
  round: number = 1;
  countdownTimer: NodeJS.Timeout;
  lobbyStartTime: number;

  onCreate(options: any) {
    console.log("Lobby created", options);
    this.setState(new LobbyState());
    this.tournamentHandler = tournamentSingletonClass.getInstance();
    this.roomId = options.t_id + "_" + this.roomId;
    this.tournamentHandler.addLobbyRoomData(this.roomId, this);
    this.eventHandler = new Events(this);
    this.lobbyStartTime = Date.now();
    console.log("Create Tournament lobby", this.roomId);
  }

  async onJoin(client: Client, options: any) {
    console.log("[LobbyRoom] Client attempting to join:", options);
    
    try {
      // Check if user is registered for this tournament
      const isRegistered = await this.checkUserRegistration(options.userId, options.t_id);
      
      if (!isRegistered) {
        console.log("[LobbyRoom] User not registered:", options.userId);
        client.send("registrationRequired", { 
          message: "You must be registered for this tournament" 
        });
        client.leave();
        return;
      }

      // Add client to lobby state
      const lobbyClient = new LobbyClient();
      lobbyClient.userId = options.userId;
      lobbyClient.sessionId = client.sessionId;
      lobbyClient.joinedAt = Date.now();
      
      this.state.clients.set(client.sessionId, lobbyClient);
      
      console.log(`[LobbyRoom] User ${options.userId} joined lobby. Total clients: ${this.state.clients.size}`);
      
      // Broadcast player joined
      this.broadcast("playerJoined", { 
        userId: options.userId,
        totalPlayers: this.state.clients.size 
      });

      // Start countdown if this is the first player
      if (this.state.clients.size === 1 && !this.countdownTimer) {
        this.startCountdown();
      }

    } catch (error) {
      console.error("[LobbyRoom] Error in onJoin:", error);
      client.send("error", { message: "Failed to join lobby" });
      client.leave();
    }
  }

  async checkUserRegistration(userId: string, tournamentId: string): Promise<boolean> {
    try {
      const response = await axios.get(`http://localhost:3000/registrations/${tournamentId}`);
      const registrations = response.data;
      
      // Check if userId exists in registrations
      const isRegistered = registrations.some((reg: any) => reg.userId === userId);
      console.log(`[LobbyRoom] Registration check for ${userId}: ${isRegistered}`);
      
      return isRegistered;
    } catch (error) {
      console.error("[LobbyRoom] Error checking registration:", error);
      return false;
    }
  }

  startCountdown() {
    console.log("[LobbyRoom] Starting 20-second countdown");
    this.state.countdown = 20;
    this.state.phase = "countdown";
    
    this.countdownTimer = setInterval(() => {
      this.state.countdown--;
      
      // Broadcast countdown update
      this.broadcast("countdownUpdate", { countdown: this.state.countdown });
      
      if (this.state.countdown <= 0) {
        this.createGameRooms();
        clearInterval(this.countdownTimer);
      }
    }, 1000);
  }

  async createGameRooms() {
    console.log("[LobbyRoom] Creating game rooms for lobby clients");
    this.state.phase = "creating_rooms";
    
    // Get all clients currently in lobby
    const lobbyClients = Array.from(this.state.clients.values());
    
    if (lobbyClients.length === 0) {
      console.log("[LobbyRoom] No clients in lobby to create rooms for");
      return;
    }

    // Create rooms only for clients present in lobby
    await this.tournamentHandler.createRoomsForLobbyClients(
      lobbyClients.map(c => ({ userId: c.userId })),
      "WM26",
      new Date()
    );

    // Assign clients to their rooms
    for (const lobbyClient of lobbyClients) {
      const roomInfo = this.tournamentHandler.getRoomDataFirstRound(
        lobbyClient.userId,
        "WM26_1"
      );
      
      if (roomInfo && roomInfo.roomId) {
        // Find the actual client by sessionId
        const client = Array.from(this.clients).find(c => c.sessionId === lobbyClient.sessionId);
        if (client) {
          console.log(`[LobbyRoom] Sending room assignment to ${lobbyClient.userId}: ${roomInfo.roomId}`);
          client.send("gameStarting", { roomId: roomInfo.roomId });
        }
      }
    }
  }

  onLeave(client: Client) {
    console.log(`[LobbyRoom] Client ${client.sessionId} left lobby`);
    
    // Remove client from state
    if(this.state.clients.has(client.sessionId))
      this.state.clients.delete(client.sessionId);
    
    // Broadcast player left
    this.broadcast("playerLeft", { 
      sessionId: client.sessionId,
      totalPlayers: this.state.clients.size 
    });
    
    // If no clients left, stop countdown
    if (this.state.clients.size === 0 && this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
      this.state.phase = "waiting";
      this.state.countdown = 20;
    }
  }

  onDispose() {
    console.log("lobby destroyed!");
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
    }
  }
}