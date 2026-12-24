const period = 1.6;
const dub = 0.22;
const rest = 0.35;

/** The squeeze of the heart is a spring that beats push, so a press in the middle of a beat adds to it. */
export class Heart {
  squeeze = 0;
  /** Where the last pulse is along the vessels: 0 at the heart, 1 at the server. */
  pulse = 2;
  private velocity = 0;
  private rhythm = 1;
  private strength = rest;

  press() {
    this.strength = 1;
    this.beat();
  }

  update(dt: number) {
    const before = this.rhythm;
    this.rhythm += dt;
    this.pulse += dt * 1.35;
    if (before < dub && this.rhythm >= dub) this.push(1.9);
    if (this.rhythm >= period) {
      this.strength = rest;
      this.beat();
    }
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.velocity += (-320 * this.squeeze - 24 * this.velocity) * h;
      this.squeeze += this.velocity * h;
    }
  }

  private beat() {
    this.rhythm = 0;
    if (this.pulse > 0.8) this.pulse = 0;
    this.push(3.8);
  }

  private push(force: number) {
    this.velocity = Math.min(this.velocity + force * this.strength, 4.2);
  }
}
