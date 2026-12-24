const period = 2.1;
const dub = 0.28;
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
    if (this.rhythm < dub) return false;
    this.strength = 1;
    this.beat();
    return true;
  }

  update(dt: number) {
    const before = this.rhythm;
    this.rhythm += dt;
    this.pulse += dt * 0.9;
    if (before < dub && this.rhythm >= dub) this.push(1.6);
    if (this.rhythm >= period) {
      this.strength = rest;
      this.beat();
    }
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.velocity += (-210 * this.squeeze - 19 * this.velocity) * h;
      this.squeeze += this.velocity * h;
    }
  }

  private beat() {
    this.rhythm = 0;
    if (this.pulse > 0.8) this.pulse = 0;
    this.push(3.1);
  }

  private push(force: number) {
    this.velocity = Math.min(this.velocity + force * this.strength, 2.7);
  }
}
