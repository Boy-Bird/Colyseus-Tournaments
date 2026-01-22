import { Room, Client } from "colyseus";
import { Schema, MapSchema, type } from "@colyseus/schema";

export class Player extends Schema {
  @type("string") userId: string;
  @type("number") coins: number;
  @type("number") x: number = 400;
  @type("number") y: number = 300;
  @type("boolean") ready: boolean = false;
}

export class TournamentGameState extends Schema {
  @type({ map: Player }) players = new MapSchema<Player>();
  @type("string") gameStatus: string = "waiting"; // waiting, ready, playing, finished
  @type("number") playerCount: number = 0;
  @type("string") roomId: string;
}

export class TournamentGameRoom extends Room<TournamentGameState> {
    maxClients = 2;

    onCreate(options: any){
        console.log("[TournamentGameRoom] tournament game room created", options);
        console.log("[Gmae Room] ROom Created");
        console.log("Colyseus roomId: ", this.roomId);
        // Initialize state
        this.setState(new TournamentGameState());
        this.state.roomId = options.roomId || this.roomId;
        
        console.log("[TournamentGameRoom] Room ID:", this.state.roomId);
    }

    onJoin(client: Client, options: any){
        console.log("[TournamentGameRoom]", client.sessionId, "joined with options:", options);
        console.log("gameRoom ID", this.roomId);
        // Create new player
        const player = new Player();
        player.userId = options.userId || client.sessionId;
        player.coins = options.coins || 100; // Default coins
        player.x = 100 + (this.state.playerCount * 200); // Spread players apart
        player.y = 300;
        
        // Add player to state
        this.state.players.set(client.sessionId, player);
        this.state.playerCount++;
        
        console.log("[GameRoom] PlayerCount: ",  this.state.playerCount);
        console.log("[TournamentGameRoom] Player added:", {
            sessionId: client.sessionId,
            userId: player.userId,
            coins: player.coins,
            playerCount: this.state.playerCount
        });
        
        // Check if room is full
        // if (this.state.playerCount >= this.maxClients) {
        //     this.state.gameStatus = "ready";
        //     console.log("[TournamentGameRoom] Room is full, game ready to start");
            
        //     // Notify all clients that game can start
        //     this.broadcast("gameReady", {
        //         playerCount: this.state.playerCount,
        //         players: Array.from(this.state.players.entries()).map(([sessionId, player]) => ({
        //             sessionId,
        //             userId: player.userId,
        //             coins: player.coins
        //         }))
        //     });
            
        //     // Auto-start game after a short delay
        //     this.clock.setTimeout(() => {
        //         this.startGame();
        //     }, 3000);
        // } else {
        //     // Notify about player joined
        //     this.broadcast("playerJoined", {
        //         sessionId: client.sessionId,
        //         userId: player.userId,
        //         playerCount: this.state.playerCount,
        //         maxClients: this.maxClients
        //     });
        // }
        this.broadcast("newplayerJoined", this.state.playerCount);
    }

    onLeave(client: Client, consented: boolean) {
        console.log("[TournamentGameRoom]", client.sessionId, "left");
        
        // Remove player from state
        if (this.state.players.has(client.sessionId)) {
            this.state.players.delete(client.sessionId);
            this.state.playerCount--;
            
            console.log("[TournamentGameRoom] Player removed, count:", this.state.playerCount);
            
            // Update game status if needed
            if (this.state.playerCount < this.maxClients && this.state.gameStatus === "ready") {
                this.state.gameStatus = "waiting";
            }
            
            // Notify remaining players
            this.broadcast("playerLeft", {
                sessionId: client.sessionId,
                playerCount: this.state.playerCount
            });
        }
    }

    startGame() {
        console.log("[TournamentGameRoom] Starting game");
        this.state.gameStatus = "playing";
        
        // Mark all players as ready
        this.state.players.forEach((player) => {
            player.ready = true;
        });
        
        this.broadcast("gameStart", {
            gameStatus: this.state.gameStatus,
            players: Array.from(this.state.players.entries()).map(([sessionId, player]) => ({
                sessionId,
                userId: player.userId,
                coins: player.coins,
                x: player.x,
                y: player.y
            }))
        });
    }

    onMessage(type: string, client: Client, message: any) {
        console.log("[TournamentGameRoom] Message received:", type, message);
        
        switch (type) {
            case "playerReady":
                if (this.state.players.has(client.sessionId)) {
                    this.state.players.get(client.sessionId).ready = true;
                    console.log("[TournamentGameRoom] Player ready:", client.sessionId);
                }
                break;
                
            case "updateCoins":
                if (this.state.players.has(client.sessionId)) {
                    this.state.players.get(client.sessionId).coins = message.coins;
                    console.log("[TournamentGameRoom] Player coins updated:", client.sessionId, message.coins);
                }
                break;
                
            case "updatePosition":
                if (this.state.players.has(client.sessionId)) {
                    const player = this.state.players.get(client.sessionId);
                    player.x = message.x;
                    player.y = message.y;
                }
                break;
        }
    }

    onDispose() {
        console.log("[TournamentGameRoom] Room disposed", this.roomId);
    }
}