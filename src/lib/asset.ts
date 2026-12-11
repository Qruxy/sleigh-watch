/** Public file URL that works under a GitHub Pages sub-path (NEXT_PUBLIC_BASE_PATH). */
export const asset = (path: string) => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}${path}`;
