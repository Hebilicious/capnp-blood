import type { Cell } from "./lane.ts";
import { sound } from "../sound.ts";

export function pump(button: HTMLElement, motion: MediaQueryList, pipelined: boolean) {
  const print = button.querySelector<HTMLElement>(".print")!;
  const cue = button.querySelector<HTMLElement>("em")!;

  function animate(element: HTMLElement, frames: Keyframe[], duration: number) {
    for (const animation of element.getAnimations()) if (!(animation instanceof CSSAnimation)) animation.cancel();
    element.animate(frames, { duration, easing: "ease-out" });
  }

  return {
    stroke(cell: Cell | undefined, elapsed: number) {
      let pushed = 0;
      if (cell) {
        if (motion.matches) pushed = 1;
        else if (cell.frame.to === "client") pushed = 1 - cell.progress;
        else pushed = Math.min(1, elapsed / .16);
      }
      print.style.setProperty("--stroke", 115 * pushed + "px");
    },
    pump() {
      if (!pipelined) return sound.inject();
      sound.pump();
      if (!motion.matches) animate(print, [
        { transform: "scale(1)" },
        { transform: "translateX(5%) scale(.78, .9) rotate(-6deg)", offset: .17 },
        { transform: "scale(1.09, 1.04) rotate(2deg)", offset: .47 },
        { transform: "scale(.96, .93)", offset: .72 },
        { transform: "none" },
      ], 335);
    },
    refuse() {
      sound.refuse();
      if (!motion.matches) animate(print, pipelined ? [
        { transform: "scale(.91, .96)" },
        { transform: "translateX(-4%) scale(.84, .98)" },
        { transform: "translateX(2%) scale(.93, .97)" },
        { transform: "none" },
      ] : [
        { transform: "none" },
        { transform: "translate(4%, 3%)", offset: .17 },
        { transform: "translate(-1.5%, -1%)", offset: .46 },
        { transform: "none" },
      ], 145);
      animate(cue, [{ backgroundColor: "#f4efe6", color: "#090909" }, {}], 220);
    },
    receive(photo: boolean) {
      sound.receive(photo);
      if (!motion.matches) animate(print, pipelined ? [
        { transform: "none" },
        { transform: "translateX(-4%) scale(1.09, 1.05) rotate(-4deg)", offset: .24 },
        { transform: "scale(.94, .91) rotate(2deg)", offset: .58 },
        { transform: "none" },
      ] : [
        { transform: "none" },
        { transform: "translate(-2%, -1.6%)", filter: "brightness(1.8)", offset: .22 },
        { transform: "none" },
      ], photo ? 380 : 245);
    },
  };
}
