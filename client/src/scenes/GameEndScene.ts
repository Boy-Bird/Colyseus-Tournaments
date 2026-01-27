import Phaser from "phaser";

export class GameEndScene extends Phaser.Scene {
  winnerName: string;

  constructor() {
    super({ key: "gameEnd" });
  }

  init(data: { winnerName?: string }) {
    this.winnerName = data.winnerName || "Unknown Player";
    console.log("GameEndScene initialized with winner:", this.winnerName);
  }

  create() {
    // Set background color
    this.cameras.main.setBackgroundColor('#1a1a2e');

    // Add celebration background effect
    this.createParticleEffect();

    // Main winner announcement
    this.add.text(400, 200, '🎉 GAME OVER 🎉', {
      fontSize: '48px',
      color: '#ffff00',
      fontStyle: 'bold'
    }).setOrigin(0.5);

    // Winner name display
    this.add.text(400, 280, `Winner: ${this.winnerName}`, {
      fontSize: '36px',
      color: '#ffffff',
      fontStyle: 'bold',
      backgroundColor: '#4a4a4a',
      padding: { x: 20, y: 10 }
    }).setOrigin(0.5);

    // Congratulations message
    this.add.text(400, 360, 'Congratulations on your victory!', {
      fontSize: '24px',
      color: '#00ff00'
    }).setOrigin(0.5);

    // Instructions
    this.add.text(400, 450, 'Press SPACE to return to sceneSelector', {
      fontSize: '18px',
      color: '#cccccc'
    }).setOrigin(0.5);

    // Add space key handler to return to lobby
    const spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    spaceKey.on('down', () => {
      this.scene.start('selector');
    });

    // Auto return to lobby after 10 seconds
    // this.time.delayedCall(10000, () => {
    //   this.scene.start('lobby');
    // });
  }

  createParticleEffect() {
    // Create simple particle effect for celebration
    // Use a simple colored rectangle if ship texture isn't available
    try {
      const particles = this.add.particles(0, 0, 'ship_0001', {
        x: { min: 0, max: 800 },
        y: { min: -50, max: 0 },
        scale: { start: 0.1, end: 0.3 },
        speed: { min: 50, max: 150 },
        lifespan: 3000,
        gravityY: 100,
        quantity: 2,
        frequency: 200,
        tint: [0xffff00, 0xff6600, 0xff0066, 0x6600ff, 0x0066ff]
      });

      // Stop particles after 5 seconds
      this.time.delayedCall(5000, () => {
        particles.stop();
      });
    } catch (error) {
      console.log("Could not create particle effect, texture may not be loaded");
      // Create simple falling rectangles as fallback
      for (let i = 0; i < 10; i++) {
        const rect = this.add.rectangle(
          Math.random() * 800, 
          -20, 
          10, 
          10, 
          [0xffff00, 0xff6600, 0xff0066, 0x6600ff, 0x0066ff][Math.floor(Math.random() * 5)]
        );
        
        this.tweens.add({
          targets: rect,
          y: 650,
          duration: 3000 + Math.random() * 2000,
          onComplete: () => rect.destroy()
        });
      }
    }
  }
}