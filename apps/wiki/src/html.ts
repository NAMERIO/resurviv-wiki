/** Markup that is already escaped. Everything else gets escaped by `html`. */
export class Raw {
    constructor(readonly value: string) {}
    toString() {
        return this.value;
    }
}

type Value = Raw | string | number | false | null | undefined | Value[];

const ESCAPES: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
};
const escape = (text: string) => text.replace(/[&<>"']/g, (c) => ESCAPES[c]);

function stringify(value: Value): string {
    if (value === false || value === null || value === undefined) return "";
    if (Array.isArray(value)) return value.map(stringify).join("");
    return value instanceof Raw ? value.value : escape(String(value));
}

export function html(strings: TemplateStringsArray, ...values: Value[]): Raw {
    return new Raw(strings.reduce((out, part, i) => out + stringify(values[i - 1]) + part));
}
