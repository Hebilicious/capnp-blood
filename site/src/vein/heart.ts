import { sound } from "../sound.ts";

export function heart(button: HTMLElement, motion: MediaQueryList) {
  const print = button.querySelector<HTMLElement>(".print")!;
  const cue = button.querySelector<HTMLElement>("em")!;

  function animate(element: HTMLElement, frames: Keyframe[], duration: number) {
    for (const animation of element.getAnimations()) if (!(animation instanceof CSSAnimation)) animation.cancel();
    element.animate(frames, { duration, easing: "ease-out" });
  }

  return {
    pump() {
      sound.pump();
      if (!motion.matches) animate(print, [
        { transform: "scale(1)" },
        { transform: "translateX(5%) scale(.78, .9) rotate(-6deg)", offset: .17 },
        { transform: "scale(1.09, 1.04) rotate(2deg)", offset: .47 },
        { transform: "scale(.96, .93)", offset: .72 },
        { transform: "none" },
      ], 470);
    },
    refuse() {
      sound.refuse();
      if (!motion.matches) animate(print, [
        { transform: "scale(.91, .96)" },
        { transform: "translateX(-4%) scale(.84, .98)" },
        { transform: "translateX(2%) scale(.93, .97)" },
        { transform: "none" },
      ], 185);
      animate(cue, [{ backgroundColor: "#f4efe6", color: "#090909" }, {}], 290);
    },
    receive(photo: boolean) {
      sound.receive(photo);
      if (!motion.matches) animate(print, [
        { transform: "none" },
        { transform: "translateX(-4%) scale(1.09, 1.05) rotate(-4deg)", offset: .24 },
        { transform: "scale(.94, .91) rotate(2deg)", offset: .58 },
        { transform: "none" },
      ], photo ? 520 : 340);
    },
  };
}
