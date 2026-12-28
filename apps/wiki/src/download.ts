import { html } from "./html.ts";

/** Image parts and sounds of guns and outfits, building views and maps. Other pictures get no button. */
const TARGETS = ":is(.cells dd > :is(img, .sound), .viewer img, figure img):not([data-downloadable])";

const template = document.createElement("template");
template.innerHTML = html`<button type="button" class="download"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 20h16" /></svg></button>`.value;

const fileName = (url: string) => decodeURIComponent(new URL(url, location.href).pathname.split("/").pop()!);

function addButtons(root: HTMLElement) {
    for (const target of root.querySelectorAll<HTMLElement>(TARGETS)) {
        target.dataset.downloadable = "";
        const button = template.content.firstElementChild!.cloneNode(true) as HTMLButtonElement;
        const file = fileName(target.dataset.sound ?? (target as HTMLImageElement).src);
        const format = file.split(".").pop()!.replace("webp", "png").toUpperCase();
        const label = target.closest("dd")?.previousElementSibling?.textContent?.trim() ?? (target as HTMLImageElement).alt;
        button.title = `Download ${format}`;
        button.ariaLabel = `Download ${label} as ${format}`;
        button.addEventListener("click", (event) => {
            event.preventDefault(); // Building views sit inside a link.
            const { sound } = target.dataset;
            if (sound) save(sound, fileName(sound));
            else downloadImage(target as HTMLImageElement);
        });
        const figure = target.closest("figure");
        if (figure) figure.append(button);
        else target.after(button);
    }
}

function save(url: string, name: string) {
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
}

async function toPng(img: HTMLImageElement): Promise<Blob> {
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext("2d")!.drawImage(img, 0, 0);
    return new Promise((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The image could not be converted"))), "image/png"),
    );
}

/** SVG and PNG files download as they are. The rest are WebP, which many programs can't open, so they become PNG. */
async function downloadImage(img: HTMLImageElement) {
    const { src } = img;
    const file = fileName(src);
    if (/\.(svg|png)$/.test(file)) return save(src, file);
    try {
        const url = URL.createObjectURL(await toPng(img));
        save(url, file.replace(/\.\w+$/, ".png"));
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
        console.error(error);
        save(src, file);
    }
}

/** Puts a download button on every target in `root`, including ones added later. */
export function mountDownloads(root: HTMLElement) {
    new MutationObserver(() => addButtons(root)).observe(root, { childList: true, subtree: true });
}
