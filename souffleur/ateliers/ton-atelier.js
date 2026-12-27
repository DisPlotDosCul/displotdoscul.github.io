// Retient comment une phrase a été dite (voir app/voute.js, Ton), sans garder la voix.
import './verrou.js';
import { relever } from './allure.js';
import { serrer } from './ton.js';
onmessage = e => { let r = null; try { r = serrer(relever(e.data.x)); } catch (x) { console.warn(x); } postMessage({ r }); };
postMessage({ bonjour: 1 });
