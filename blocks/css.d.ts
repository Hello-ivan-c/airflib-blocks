/**
 * Side-effect stylesheet imports (`import "./name.css"`).
 * Bundlers pull CSS; TypeScript only needs the module to exist (TS2882).
 */
declare module "*.css";
