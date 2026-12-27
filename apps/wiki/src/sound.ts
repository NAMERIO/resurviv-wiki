import type { Sound } from "@resurviv-wiki/types";
import { html, Raw } from "./html.ts";

/**
 * A play button for one sound. Browsers' own players round lengths down to whole seconds,
 * so most of the game's sounds would read 0:00 and seem to do nothing.
 */
export const player = (sound: Sound, label: string): Raw =>
    html`<button type="button" class="sound" data-sound="./${sound.src}" data-length="${sound.seconds}s" aria-label="Play ${label}">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path class="play-icon" d="M7 4v16l13-8z" /><path class="stop-icon" d="M6 6h12v12H6z" /></svg>
        <span role="status">${sound.seconds}s</span><i><i></i></i></button>`;

let stop: (() => void) | undefined;

function play(button: HTMLButtonElement) {
    const audio = new Audio(button.dataset.sound);
    const text = button.querySelector("span")!;
    const bar = button.querySelector<HTMLElement>("i > i")!;
    let progress: Animation | undefined;
    let done = false;
    const finish = (message = button.dataset.length!) => {
        if (done) return;
        done = true;
        audio.pause();
        progress?.cancel();
        button.classList.remove("playing");
        text.textContent = message;
        if (stop === finishNow) stop = undefined;
    };
    const finishNow = () => finish();
    stop = finishNow;
    text.textContent = button.dataset.length!;
    button.classList.add("playing");
    audio.addEventListener("playing", () => {
        progress = bar.animate([{ width: "0" }, { width: "100%" }], { duration: audio.duration * 1000, fill: "forwards" });
    });
    audio.addEventListener("ended", finishNow);
    audio.play().catch((error: DOMException) => {
        if (done) return; // Stopped by the reader before it started.
        console.error(error);
        finish(error.name === "NotAllowedError" ? "Blocked by the browser" : "Could not play");
    });
}

export function mountSounds() {
    document.addEventListener("click", (event) => {
        const button = (event.target as Element).closest<HTMLButtonElement>(".sound");
        if (!button) return;
        const wasPlaying = button.classList.contains("playing");
        stop?.();
        if (!wasPlaying) play(button);
    });
    addEventListener("hashchange", () => stop?.());
}
