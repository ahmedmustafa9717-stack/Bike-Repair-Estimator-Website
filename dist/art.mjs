const shapes = {
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  reset: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h6"/>',
  ticket:
    '<path d="M2 5h20v5a2.2 2.2 0 0 0 0 4v5H2v-5a2.2 2.2 0 0 0 0-4Zm13 1v2m0 3v2m0 3v2"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 6 9 7 9-7"/>',
  phone:
    '<path d="m5 2 4 1 1 5-2 2a15 15 0 0 0 6 6l2-2 5 1 1 4-3 3C11 22 2 13 2 5Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bolt: '<path fill="currentColor" stroke="none" d="M14 0 3 14h7L8 24 21 9h-8z"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2m0 3h.01"/>',
  tag: '<path d="M3 3h9l9 9q1 1 0 2l-7 7q-1 1-2 0l-9-9Z"/><circle cx="8" cy="8" r="1.4"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M5 16H3V3h13v2"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  check: '<path d="m4 12 5 5 11-11"/>',
  x: '<path d="M5 5l14 14M5 19 19 5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
};
export function icon(name) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' +
    shapes[name] +
    "</svg>"
  );
}
function repeat(n, html) {
  return Array.from(
    { length: n },
    (_, i) =>
      '<g transform="rotate(' + (i * 360) / n + ' 32 32)">' + html + "</g>",
  ).join("");
}
const artwork = {
  tune: '<path fill="white" d="M41 54 8 21l-4-11 6-5 11 5 33 33-2 10-7 2Z"/><path fill="var(--orange)" d="m35 41 6-6 15 12-1 8-8 1Z"/><path fill="white" d="M7 47 34 22A15 15 0 0 1 52 4L42 14l2 7 7 2 10-10a15 15 0 0 1-18 18L17 57A7.1 7.1 0 0 1 7 47Z"/><path d="m19 45 18-18M12 51h.1m30-9 8 8M10 10l12 12"/>',
  flat: '<g transform="rotate(27 32 32)"><ellipse cx="32" cy="32" rx="21" ry="29" fill="white"/><ellipse cx="36" cy="32" rx="17" ry="28"/><ellipse cx="36" cy="32" rx="12" ry="22"/><path d="M39 11c-13 9-14 35 0 42M11 32h8m-7-7 8 1m-6-8 7 2M18 12l6 2m0-7 5 2M12 39l8-1m-6 8 7-2m-3 8 6-2m0 7 5-2"/></g><path fill="var(--orange)" stroke="none" d="m52 25-12 17h8l-4 13 15-19h-9Z"/>',
  brakes:
    '<g transform="rotate(18 32 32)"><path d="M8 22Q12 15 24 14V6h14v8q10 1 17 8l-5 30q-19 9-37 0Z" fill="white"/><path d="M15 26q16-10 33 0l-4 21q-13 5-25 0Z" fill="var(--orange)"/><circle cx="31" cy="10" r="1"/><path d="m22 23 4 26m14-26-4 26M8 22l-2 6 5 28q20 9 37 0l2-4"/></g>',
  chain:
    '<g transform="rotate(-42 32 32)">' +
    [-1, 0, 1]
      .map(
        (v, i) =>
          '<g transform="translate(' +
          v * 21 +
          ' 0)"><path fill="' +
          (i === 1 ? "var(--orange)" : "white") +
          '" d="M22 23q10 3 20 0a9 9 0 0 1 0 18q-10-3-20 0a9 9 0 0 1 0-18Z"/><circle cx="22" cy="32" r="3" fill="white"/><circle cx="42" cy="32" r="3" fill="white"/></g>',
      )
      .join("") +
    "</g>",
  wheel:
    '<circle cx="32" cy="32" r="28"/><circle cx="32" cy="32" r="24"/>' +
    repeat(16, '<path stroke-width="1.6" d="m32 8 4 23"/>') +
    '<circle cx="32" cy="32" r="6" fill="var(--orange)"/><path d="M32 9v5M32 32h.1"/>',
  clean:
    '<g transform="translate(-2 10) scale(.87)">' +
    repeat(16, '<path d="M29 9V4h6v5" fill="white"/>') +
    '<circle cx="32" cy="32" r="23" fill="white"/><circle cx="32" cy="32" r="16"/>' +
    repeat(5, '<path d="m32 17-6 13 5 3Z" fill="currentColor"/>') +
    '<circle cx="32" cy="32" r="6" fill="white"/></g><path fill="var(--orange)" stroke="white" stroke-width="6" paint-order="stroke" d="m48 0 4 12 12 4-12 4-4 12-4-12-12-4 12-4Zm10 28 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/>',
};
export function art(id) {
  return (
    '<svg aria-hidden="true" class="art" viewBox="0 0 64 64" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="2.8">' +
    artwork[id] +
    "</svg>"
  );
}
