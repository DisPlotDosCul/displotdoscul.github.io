// Le verrou : dans chaque atelier qui touche à un son ou à un texte, rien ne peut partir ailleurs que sur le site lui-même.
// C'est la troisième barrière. Les deux autres : la règle de sécurité posée par sw.js sur chaque atelier (connect-src 'self'), et sw.js qui refuse toute demande vers l'extérieur.
const vrai = self.fetch?.bind(self), refus = () => { throw new TypeError('Le Souffleur ne parle à personne.'); };
self.fetch = (r, o) => new URL(typeof r === 'string' ? r : r.url || String(r), self.location.href).origin === self.location.origin ? vrai(r, o) : Promise.reject(new TypeError('Le Souffleur ne parle à personne.'));
for (const k of ['WebSocket', 'WebSocketStream', 'EventSource', 'WebTransport', 'XMLHttpRequest', 'RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel', 'BroadcastChannel']) if (k in self) try { Object.defineProperty(self, k, { value: refus, writable: false, configurable: false }); } catch { /* absent ici */ }
if (self.navigator?.sendBeacon) try { Object.defineProperty(self.navigator, 'sendBeacon', { value: refus, writable: false, configurable: false }); } catch { /* absent ici */ }
/** essaie vraiment d'envoyer quelque chose dehors, sans passer par la barrière ci-dessus ; rend vrai si c'est refusé */
self.sortieRefusee = async () => { try { await vrai('https://example.com/', { method: 'POST', mode: 'no-cors', body: 'essai', cache: 'no-store' }); return false; } catch { return true; } };
