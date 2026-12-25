/** A build that holds only the forge scene, for showing a look before the rest of the game is given it. */
export const DEMO = (import.meta as any).env?.VITE_SCENE === 'forge' || /[?&]scene=forge/.test(location.search);
