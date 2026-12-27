// Le dessinateur : reçoit une image, rend une liste de formes, oublie l'image.
import './verrou.js';
import * as ort from '../moteur/ort.wasm.min.mjs';
import { portrait } from './visage.js';
import * as reserve from './reserve.js';
ort.env.wasm.wasmPaths = new URL('../moteur/', import.meta.url).href; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1; ort.env.logLevel = 'error';
let S; const pret = () => S ||= Promise.all(['visage-zones.onnx', 'visage-reperes.onnx'].map(async n => ort.InferenceSession.create(await reserve.octets(n), { executionProviders: ['wasm'], logSeverityLevel: 3 })));
onmessage = async e => { const { n, d, w, h } = e.data; try { const [z, r] = await pret(); postMessage({ n, r: await portrait(ort, z, r, { d, w, h }) }); } catch (x) { S = null; postMessage({ n, err: String(x?.message || x) }); } };
postMessage({ bonjour: 1 });
