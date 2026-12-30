// =====================================================================
//  Spieler-Kameras (WebRTC direkt im Browser)
//  Jeder Spieler kann seine Kamera senden; Stream-Seite, Regie und
//  (optional) die anderen Spieler empfangen sie.
//  Signalisierung über Firebase:  <raum>/pcamrtc/<sender>/peers/<empfänger>
//  Wer gerade sendet, steht unter: <raum>/pcams/<platz> = { session, active }
// =====================================================================
import { ref, onValue, set, update, push, remove } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';
import { db, rtcConfig, ROOMS_ROOT, tabSessionId } from './shared.js';

const CAM_CONSTRAINTS = {
  video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } },
  audio: false
};

// Qualität je Empfänger: Der Stream (OBS) bekommt volle Qualität, die Mitspieler ein
// kleineres Bild (Größe passend zur Anzeige) – sonst reicht der Upload bei vielen Spielern nicht.
const CAM_QUALITY = {
  player: { stream: { height: 540, bitrate: 2_000_000 }, other: { height: 360, bitrate: 1_200_000 } },
  host: { stream: { height: 720, bitrate: 5_000_000 }, other: { height: 720, bitrate: 2_500_000 } }
};

/** Bildgröße und Bitrate einer Kamera-Verbindung einstellen (nach dem Verbindungsaufbau aufrufen). */
export async function tuneCamSender(pc, kind, isStream) {
  const q = CAM_QUALITY[kind][isStream ? 'stream' : 'other'];
  for (const sender of pc.getSenders()) {
    if (sender.track?.kind !== 'video') continue;
    try {
      const params = sender.getParameters();
      if (!params.encodings?.length) continue;
      const h = sender.track.getSettings().height || q.height;
      params.encodings[0].maxBitrate = q.bitrate;
      params.encodings[0].scaleResolutionDownBy = Math.max(1, h / q.height);
      if (isStream) params.encodings[0].priority = 'high';
      await sender.setParameters(params);
    } catch (err) {
      console.warn('Kamera-Qualität konnte nicht gesetzt werden', err);
    }
  }
}

// ---------------------------------------------------------------------
//  Senden (Spieler)
// ---------------------------------------------------------------------
export class PlayerCamPublisher {
  constructor(getRoomId) {
    this.getRoomId = getRoomId;
    this.stream = null;
    this.session = null;
    this.slot = null;
    this.peers = new Map();
    this.pendingIce = new Map();
    this.handledIce = new Set();
    this.processedOffers = new Set();
    this.unsub = null;
  }

  get active() {
    return !!this.stream;
  }

  async start(slot) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Dein Browser unterstützt keine Kamera (HTTPS nötig).');
    await this.stop();
    this.stream = await navigator.mediaDevices.getUserMedia(CAM_CONSTRAINTS);
    this.slot = slot;
    this.session = `pc_${tabSessionId}_${Date.now().toString(36)}`;
    const roomId = this.getRoomId();
    this.unsub = onValue(ref(db, `${ROOMS_ROOT}/${roomId}/pcamrtc/${this.session}/peers`), (snap) => {
      const peersVal = snap.val() || {};
      for (const viewerId of Array.from(this.peers.keys())) {
        if (!peersVal[viewerId]) this.closePeer(viewerId);
      }
      Object.entries(peersVal).forEach(([viewerId, data]) => this.handleViewer(viewerId, data));
    });
    await set(ref(db, `${ROOMS_ROOT}/${roomId}/pcams/${slot}`), { session: this.session, active: true, at: Date.now() });
    return this.stream;
  }

  async stop() {
    const roomId = this.getRoomId();
    if (this.unsub) { this.unsub(); this.unsub = null; }
    Array.from(this.peers.keys()).forEach((v) => this.closePeer(v));
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.slot !== null && this.session) {
      await set(ref(db, `${ROOMS_ROOT}/${roomId}/pcams/${this.slot}`), null).catch(() => {});
      await remove(ref(db, `${ROOMS_ROOT}/${roomId}/pcamrtc/${this.session}`)).catch(() => {});
    }
    this.slot = null;
    this.session = null;
    this.processedOffers.clear();
    this.handledIce.clear();
  }

  closePeer(viewerId) {
    const pc = this.peers.get(viewerId);
    if (pc) { try { pc.close(); } catch {} }
    this.peers.delete(viewerId);
    this.pendingIce.delete(viewerId);
  }

  async handleViewer(viewerId, data) {
    if (!this.stream || !data?.offer) return;
    const roomId = this.getRoomId();
    const base = `${ROOMS_ROOT}/${roomId}/pcamrtc/${this.session}/peers/${viewerId}`;
    const offerKey = `${viewerId}_${data.offer.sdp?.length}_${data.createdAt}`;
    if (!this.processedOffers.has(offerKey)) {
      this.processedOffers.add(offerKey);
      this.closePeer(viewerId);
      const pc = new RTCPeerConnection(rtcConfig);
      this.peers.set(viewerId, pc);
      this.stream.getTracks().forEach((t) => pc.addTrack(t, this.stream));
      pc.onicecandidate = (e) => {
        if (e.candidate) push(ref(db, `${base}/hostCandidates`), e.candidate.toJSON()).catch(() => {});
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.closePeer(viewerId);
      };
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await tuneCamSender(pc, 'player', data.role === 'stream');
        await update(ref(db, base), { answer: { type: answer.type, sdp: answer.sdp } });
        for (const c of this.pendingIce.get(viewerId) || []) {
          await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
        }
        this.pendingIce.delete(viewerId);
      } catch (err) {
        console.warn('Spieler-Cam: Verbindung fehlgeschlagen', err);
      }
    }
    const pc = this.peers.get(viewerId);
    if (!pc || !data.viewerCandidates) return;
    for (const [k, c] of Object.entries(data.viewerCandidates)) {
      const key = `${viewerId}_${k}`;
      if (this.handledIce.has(key)) continue;
      this.handledIce.add(key);
      if (pc.remoteDescription) await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
      else {
        const arr = this.pendingIce.get(viewerId) || [];
        arr.push(c);
        this.pendingIce.set(viewerId, arr);
      }
    }
  }
}

// ---------------------------------------------------------------------
//  Empfangen (Stream, Regie, Spieler)
// ---------------------------------------------------------------------
export class PlayerCamViewer {
  /**
   * @param getRoomId  Funktion, die den Raum-Code liefert
   * @param onStream   (slot, MediaStream|null) => void
   * @param role       'stream' = volle Qualität (OBS), sonst kleineres Bild
   */
  constructor(getRoomId, onStream, role = 'player') {
    this.role = role;
    this.getRoomId = getRoomId;
    this.onStream = onStream;
    this.viewerId = `v_${tabSessionId}`;
    this.conns = new Map(); // slot -> { session, pc, unsub, handled:Set, pending:[] }
    this.streams = new Map(); // slot -> MediaStream
    window.addEventListener('beforeunload', () => this.disconnectAll());
  }

  /** pcamsState = Raum.pcams (Platz -> {session, active}); skipSlot = eigener Platz (nicht sich selbst empfangen). */
  sync(pcamsState, enabled, skipSlot = null) {
    const wanted = new Map();
    if (enabled && pcamsState) {
      Object.entries(pcamsState).forEach(([slot, v]) => {
        if (v && v.active && v.session && Number(slot) !== skipSlot) wanted.set(Number(slot), v.session);
      });
    }
    for (const [slot, c] of Array.from(this.conns.entries())) {
      if (wanted.get(slot) !== c.session) this.disconnect(slot);
    }
    for (const [slot, session] of wanted.entries()) {
      if (!this.conns.has(slot)) this.connect(slot, session);
    }
  }

  getStream(slot) {
    return this.streams.get(slot) || null;
  }

  disconnect(slot, removeFromDb = true) {
    const c = this.conns.get(slot);
    if (!c) return;
    if (c.unsub) c.unsub();
    try { c.pc.close(); } catch {}
    if (removeFromDb) remove(ref(db, `${ROOMS_ROOT}/${this.getRoomId()}/pcamrtc/${c.session}/peers/${this.viewerId}`)).catch(() => {});
    this.conns.delete(slot);
    this.streams.delete(slot);
    this.onStream(slot, null);
  }

  disconnectAll() {
    Array.from(this.conns.keys()).forEach((s) => this.disconnect(s));
  }

  async connect(slot, session) {
    const base = `${ROOMS_ROOT}/${this.getRoomId()}/pcamrtc/${session}/peers/${this.viewerId}`;
    const pc = new RTCPeerConnection(rtcConfig);
    const c = { session, pc, unsub: null, handled: new Set(), pending: [] };
    this.conns.set(slot, c);
    pc.addTransceiver('video', { direction: 'recvonly' });
    pc.ontrack = (e) => {
      const stream = e.streams?.[0] || new MediaStream([e.track]);
      this.streams.set(slot, stream);
      this.onStream(slot, stream);
    };
    pc.onicecandidate = (e) => {
      if (e.candidate && this.conns.get(slot) === c) push(ref(db, `${base}/viewerCandidates`), e.candidate.toJSON()).catch(() => {});
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' && this.conns.get(slot) === c) {
        // neu versuchen
        this.disconnect(slot);
        setTimeout(() => this.connect(slot, session), 1500);
      }
    };
    try {
      await remove(ref(db, base)).catch(() => {});
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await set(ref(db, base), { offer: { type: offer.type, sdp: offer.sdp }, role: this.role, createdAt: Date.now() });
      c.unsub = onValue(ref(db, base), async (snap) => {
        const val = snap.val();
        if (!val || this.conns.get(slot) !== c) return;
        if (val.answer && !pc.currentRemoteDescription) {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(val.answer));
            for (const cand of c.pending) await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            c.pending.length = 0;
          } catch {}
        }
        if (val.hostCandidates) {
          for (const [k, cand] of Object.entries(val.hostCandidates)) {
            if (c.handled.has(k)) continue;
            c.handled.add(k);
            if (pc.remoteDescription) await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            else c.pending.push(cand);
          }
        }
      });
    } catch (err) {
      console.warn('Spieler-Cam: Empfang fehlgeschlagen', err);
      this.disconnect(slot, false);
    }
  }
}

/** Setzt einen Stream in ein <video> innerhalb von container (legt es bei Bedarf an). */
export function attachCamVideo(container, stream, mirrored = true) {
  if (!container) return;
  let v = container.querySelector('video.pcam-video');
  if (!stream) {
    if (v) v.remove();
    container.classList.remove('has-cam');
    return;
  }
  if (!v) {
    v = document.createElement('video');
    v.className = 'pcam-video';
    v.autoplay = true;
    v.muted = true;
    v.playsInline = true;
    container.prepend(v);
  }
  v.classList.toggle('mirrored', mirrored);
  if (v.srcObject !== stream) v.srcObject = stream;
  v.play().catch(() => {});
  container.classList.add('has-cam');
}
