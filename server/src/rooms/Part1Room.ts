import { Room, Client } from "colyseus";
import { Schema, type, MapSchema } from "@colyseus/schema";

export class Player extends Schema {
  @type("number") x: number;
  @type("number") y: number;
  @type("string") name: string;
}

export class MyRoomState extends Schema {
  @type("number") mapWidth: number;
  @type("number") mapHeight: number;
  @type("string") winner: string = "";
  @type({ map: Player }) players = new MapSchema<Player>();
}

export class Part1Room extends Room {
  state = new MyRoomState();

  onCreate(options: any) {
    console.log("Part1Room created!", options, this.roomId);

    // If a specific roomId is provided, use it
    if (options.roomId) {
      this.roomId = options.roomId;
      console.log("Using custom roomId:", this.roomId);
    }

    // set map dimensions
    this.state.mapWidth = 800;
    this.state.mapHeight = 600;

    // handle player input
    this.onMessage(0, (client, input) => {
      const player = this.state.players.get(client.sessionId);
      const velocity = 2;

      if (input.left) {
        player.x -= velocity;
      } else if (input.right) {
        player.x += velocity;
      }

      if (input.up) {
        player.y -= velocity;
      } else if (input.down) {
        player.y += velocity;
      }
    });

    // handle winner selection with "w" key
    this.onMessage("selectWinner", (client, message) => {
      if (message.key === "w") {
        this.selectRandomWinner();
      }
    });
  }

  selectRandomWinner() {
    const playerIds = Array.from(this.state.players.keys());
    
    if (playerIds.length === 0) {
      console.log("No players in room to select winner");
      return;
    }

    // Select random winner
    const randomIndex = Math.floor(Math.random() * playerIds.length);
    const winnerId = playerIds[randomIndex];
    const winnerPlayer = this.state.players.get(winnerId);
    
    // Update state with winner
    this.state.winner = winnerPlayer.name;
    
    console.log(`Winner selected: ${winnerPlayer.name} (${winnerId})`);
    
    // Send winner message to all clients
    this.broadcast("winner", {
      winnerId: winnerId,
      winnerName: winnerPlayer.name,
      message: `🎉 ${winnerPlayer.name} wins Part 1! 🎉`
    });

    // Send game end message to all clients after a short delay
    setTimeout(() => {
      this.broadcast("gameEnd", {
        winnerName: winnerPlayer.name
      });
      
      // Dispose the room after clients have time to process the game end
      setTimeout(() => {
        console.log(`Disposing Part1Room ${this.roomId} after winner selection`);
        this.disconnect();
      }, 2000); // 2 second delay to allow clients to transition
    }, 3000); // 3 second delay to show winner message
  }

  onJoin(client: Client, options: any) {
    console.log(client.sessionId, "joined!", options, this.roomId);

    // create player at random position.
    const player = new Player();
    player.x = Math.random() * this.state.mapWidth;
    player.y = Math.random() * this.state.mapHeight;
    player.name = options.userName || options.userId || client.sessionId;
    this.state.players.set(client.sessionId, player);
  }

  onLeave(client: Client, consented: boolean) {
    console.log(client.sessionId, "left!");
    this.state.players.delete(client.sessionId);
  }

  onDispose() {
    console.log("room", this.roomId, "disposing...");
  }
}
