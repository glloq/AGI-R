/**
 * Where the AGI-R console screen sits inside its entity box (local axes, front facing +Z). Shared
 * by the chassis builder and the runtime screen so the dynamic picture always fits the bezel,
 * whatever the console size. The geometry lives in content (terminal-screen.ts): the robot's
 * approach and the terminal camera read it too.
 */
export { arcadeScreenLayout, consoleScreenRect, terminalScreenLayout } from '../../content/terminal-screen';
