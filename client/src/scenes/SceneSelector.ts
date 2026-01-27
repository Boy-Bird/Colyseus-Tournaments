import Phaser from "phaser";

export class SceneSelector extends Phaser.Scene {
  parts = {
    "1": "Basic Player Movement",
    "2": "Interpolation",
    "3": "Client-predicted Input",
    "4": "Fixed Tickrate Tournaments!!!",
  };

  private usernameInput: any;

  constructor() {
    super({ key: "selector", active: true });
  }

  preload() {
    // update menu background color
    this.cameras.main.setBackgroundColor(0x000000);

    // preload demo assets
    this.load.image("ship_0001", "assets/ship_0001.png");
    // this.load.image("ship_0001", "https://cdn.glitch.global/3e033dcd-d5be-4db4-99e8-086ae90969ec/ship_0001.png");
  }

  create() {
    // automatically navigate to hash scene if provided
    if (window.location.hash) {
      this.runScene(window.location.hash.substring(1));
      return;
    }

    const textStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      color: "#ff0000",
      fontSize: "32px",
      // fontSize: "24px",
      fontFamily: "Arial",
    };

    for (let partNum in this.parts) {
      const index = parseInt(partNum) - 1;
      const label = this.parts[partNum];

      // this.add.text(32, 32 + 32 * index, `Part ${partNum}: ${label}`, textStyle)
      this.add
        .text(130, 150 + 70 * index, `Part ${partNum}: ${label}`, textStyle)
        .setInteractive()
        .setPadding(6)
        .on("pointerdown", () => {
          this.runScene(`part${partNum}`);
        });
    }

    // Add username input label
    this.add.text(120, 30, "Enter Username:", {
      color: "#ffffff",
      fontSize: "24px",
      fontFamily: "Arial",
    });

    // Create a simple input field using DOM element
    this.createUsernameInput();
  }

  createUsernameInput() {
    // Create DOM input element
    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "Enter your username";
    input.style.position = "absolute";
    input.style.left = "120px";
    input.style.top = "170px";
    input.style.width = "540px";
    input.style.height = "40px";
    input.style.fontSize = "18px";
    input.style.padding = "10px";
    input.style.border = "2px solid #CD853F";
    input.style.borderRadius = "8px";
    input.style.backgroundColor = "#FFF8E7";
    input.style.color = "#5C3317";
    input.id = "usernameInput";

    document.body.appendChild(input);
    this.usernameInput = input;
  }

  runScene(key: string) {
    const userId = this.usernameInput?.value || "Anonymous";
    this.cleanupInput();
    
    // For part1, go to lobby first
    if (key === "part1") {
      this.scene.start("lobby", { userId });
    } else {
      this.scene.start(key, { userId });
    }
    this.scene.stop("selector");
  }

  cleanupInput() {
    if (this.usernameInput && this.usernameInput.parentNode) {
      this.usernameInput.parentNode.removeChild(this.usernameInput);
      this.usernameInput = null;
    }
  }


}
