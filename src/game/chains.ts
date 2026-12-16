import * as THREE from 'three';
import { createMagicCircleTexture, createRadialGlowTexture } from './textures';

export interface ChasingChain {
  id: number;
  group: THREE.Group;
  circle: THREE.Mesh;
  tipGroup: THREE.Group;
  links: THREE.Mesh[];
  origin: THREE.Vector3;
  headPos: THREE.Vector3;
  vel: THREE.Vector3;
  spine: THREE.Vector3[];
  state: 0 | 1 | 2; // 0 = summoning, 1 = chasing, 2 = dispelling
  t: number;
  hit: boolean;
  curveSign: number;
  waveFreq: number;
  turnRate: number;
  speed: number;
}

export interface ChainEruption {
  x: number;
  z: number;
  group: THREE.Group;
  circle: THREE.Mesh;
  spikes: THREE.Group[];
  t: number;
  hit: boolean;
  erupted: boolean;
}

export interface WrapBinding {
  group: THREE.Group;
  strands: THREE.Mesh[][];
  t: number;
  progress: number;
  tightness: number;
}

const LINK_COUNT = 46;
const _X = new THREE.Vector3(1, 0, 0);
const _Z = new THREE.Vector3(0, 0, 1);
const _tmpDir = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();

function orientLink(mesh: THREE.Object3D, dir: THREE.Vector3, roll: number) {
  _tmpDir.copy(dir);
  if (_tmpDir.lengthSq() < 1e-6) _tmpDir.set(0, 0, 1);
  _tmpDir.normalize();
  _q1.setFromUnitVectors(_X, _tmpDir);
  _q2.setFromAxisAngle(_tmpDir, roll);
  mesh.quaternion.copy(_q2.multiply(_q1));
}

export interface ShatterShard {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

export class ChainMagicSystem {
  public chains: ChasingChain[] = [];
  public eruptions: ChainEruption[] = [];
  public shards: ShatterShard[] = [];
  public wrap: WrapBinding | null = null;
  private nextId = 1;

  private linkGeo = new THREE.TorusGeometry(0.145, 0.048, 8, 14);
  private tipGeo = new THREE.ConeGeometry(0.16, 0.56, 6);
  private collarGeo = new THREE.CylinderGeometry(0.13, 0.16, 0.16, 8);
  private chainMat = new THREE.MeshStandardMaterial({
    color: 0x8992a2,
    roughness: 0.28,
    metalness: 0.82,
    emissive: new THREE.Color(0x281838),
    emissiveIntensity: 0.45,
  });
  private tipMat = new THREE.MeshStandardMaterial({
    color: 0xb0bac9,
    roughness: 0.22,
    metalness: 0.88,
    emissive: new THREE.Color(0x521d46),
    emissiveIntensity: 0.5,
  });
  private circleTex: THREE.CanvasTexture;
  private outerCircleTex: THREE.CanvasTexture;
  private tipGlowTex: THREE.CanvasTexture;
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.circleTex = createMagicCircleTexture('#c074ff', '#ff477e', 'chain', 4);
    this.outerCircleTex = createMagicCircleTexture('#ff5588', '#b66eff', 'chain', 4);
    this.tipGlowTex = createRadialGlowTexture('rgba(200, 140, 255, 0.95)', 'rgba(200, 140, 255, 0)');
  }

  private createCircleMesh(radius: number): THREE.Mesh {
    const mat = new THREE.MeshBasicMaterial({
      map: this.circleTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const inner = new THREE.Mesh(new THREE.CircleGeometry(radius, 36), mat);
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.82, radius * 1.18, 36),
      new THREE.MeshBasicMaterial({
        map: this.outerCircleTex,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    outer.position.z = 0.01;
    inner.add(outer);
    return inner;
  }

  /**
   * Fires a living, chasing serpentine chain from Revchi toward Asta.
   */
  public spawnChasingChain(
    originX: number,
    originZ: number,
    targetX: number,
    targetZ: number,
    opts: { speed: number; turnRate: number; lateralBias?: number },
  ) {
    const group = new THREE.Group();
    const origin = new THREE.Vector3(originX, 1.45, originZ);

    const circle = this.createCircleMesh(1.22);
    circle.position.copy(origin);
    circle.lookAt(targetX, 1.35, targetZ);
    circle.scale.setScalar(0.01);
    group.add(circle);

    // Sharp forged iron spearhead tip + collar + glow sprite
    const tipGroup = new THREE.Group();
    const cone = new THREE.Mesh(this.tipGeo, this.tipMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.z = 0.24;
    tipGroup.add(cone);

    const collar = new THREE.Mesh(this.collarGeo, this.chainMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.z = -0.05;
    tipGroup.add(collar);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.tipGlowTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.scale.set(1.3, 1.3, 1);
    tipGroup.add(glow);
    tipGroup.visible = false;
    group.add(tipGroup);

    const links: THREE.Mesh[] = [];
    for (let i = 0; i < LINK_COUNT; i++) {
      const lk = new THREE.Mesh(this.linkGeo, this.chainMat);
      lk.scale.set(1.45, 0.92, 0.92);
      lk.visible = false;
      lk.castShadow = true;
      group.add(lk);
      links.push(lk);
    }

    // Initial launch vector curves outward before homing onto Asta (never a ruler-straight line!)
    const toTarget = new THREE.Vector3(targetX - originX, 0, targetZ - originZ).normalize();
    const sideBias = opts.lateralBias ?? (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.35);
    const perp = new THREE.Vector3(-toTarget.z, 0, toTarget.x);
    const initDir = toTarget.clone().addScaledVector(perp, sideBias).normalize();

    const spine: THREE.Vector3[] = [];
    for (let i = 0; i < LINK_COUNT; i++) {
      spine.push(origin.clone());
    }

    this.scene.add(group);
    this.chains.push({
      id: this.nextId++,
      group,
      circle,
      tipGroup,
      links,
      origin,
      headPos: origin.clone().addScaledVector(initDir, 0.6),
      vel: initDir.multiplyScalar(opts.speed),
      spine,
      state: 0,
      t: 0,
      hit: false,
      curveSign: Math.sign(sideBias) || 1,
      waveFreq: 9 + Math.random() * 4,
      turnRate: opts.turnRate,
      speed: opts.speed,
    });
  }

  /**
   * Spawns a ground Chain Eruption circle under Asta that spears upward after warning.
   */
  public spawnEruption(x: number, z: number) {
    const group = new THREE.Group();
    const circle = this.createCircleMesh(1.88);
    circle.position.set(0, 0.08, 0);
    circle.rotation.x = -Math.PI / 2;
    group.add(circle);

    const spikes: THREE.Group[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rr = i === 0 ? 0 : 1.05;
      const sk = new THREE.Group();
      for (let j = 0; j < 8; j++) {
        const lk = new THREE.Mesh(this.linkGeo, this.chainMat);
        lk.position.set(0, 0.28 + j * 0.44, 0);
        lk.scale.set(1.45, 0.9, 0.9);
        lk.rotation.set(0, j % 2 ? Math.PI / 2 : 0, Math.PI / 2);
        sk.add(lk);
      }
      const cone = new THREE.Mesh(this.tipGeo, this.tipMat);
      cone.position.set(0, 3.85, 0);
      sk.add(cone);

      sk.position.set(Math.cos(a) * rr, 0, Math.sin(a) * rr);
      sk.scale.y = 0.01;
      group.add(sk);
      spikes.push(sk);
    }

    group.position.set(x, 0, z);
    this.scene.add(group);
    this.eruptions.push({
      x,
      z,
      group,
      circle,
      spikes,
      t: 0,
      hit: false,
      erupted: false,
    });
  }

  /**
   * Starts a dynamic 3D chain wrap coiling around Asta's body and arms.
   */
  public startWrapAround(x: number, z: number) {
    if (this.wrap) return;
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    this.scene.add(group);

    // Two opposing helical coils wrapping chest, waist, and shoulders
    const strands: THREE.Mesh[][] = [[], []];
    for (let s = 0; s < 2; s++) {
      const count = s === 0 ? 58 : 34;
      for (let i = 0; i < count; i++) {
        const lk = new THREE.Mesh(this.linkGeo, this.chainMat);
        lk.scale.set(0.7, 0.45, 0.45);
        lk.visible = false;
        group.add(lk);
        strands[s].push(lk);
      }
    }
    this.wrap = { group, strands, t: 0, progress: 0, tightness: 2.1 };
  }

  public updateWrap(dt: number, x: number, z: number) {
    const w = this.wrap;
    if (!w) return;
    w.t += dt;
    w.progress = Math.min(1, w.t / 0.28);
    const k = Math.min(1, w.t / 0.36);
    const ease = 1 - Math.pow(1 - k, 3);
    w.tightness = THREE.MathUtils.lerp(2.1, 1.0, ease);
    w.group.position.set(x, 0, z);

    const posA = new THREE.Vector3();
    const posB = new THREE.Vector3();
    w.strands.forEach((strand, sIdx) => {
      const n = strand.length;
      const fn = (u: number, out: THREE.Vector3) => {
        if (sIdx === 0) {
          const th = u * 3.6 * Math.PI * 2 + 0.4;
          out.set(Math.cos(th) * 0.48 * w.tightness, 0.45 + u * 1.15, Math.sin(th) * 0.32 * w.tightness);
        } else {
          const th = -u * 2.2 * Math.PI * 2 + 1.8;
          out.set(Math.cos(th) * 0.44 * w.tightness, 0.6 + u * 0.85, Math.sin(th) * 0.34 * w.tightness);
        }
        return out;
      };
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        const lk = strand[i];
        if (u > w.progress) {
          lk.visible = false;
          continue;
        }
        lk.visible = true;
        fn(u, posA);
        fn(Math.min(1, u + 0.5 / n), posB);
        lk.position.copy(posA);
        orientLink(lk, posB.sub(posA), i % 2 ? Math.PI / 2 : 0);
      }
    });
  }

  public clearWrap() {
    if (!this.wrap) return;
    this.scene.remove(this.wrap.group);
    this.wrap = null;
  }

  /**
   * Shatters bound chains into flying iron link shards when Asta cleaves free with his sword.
   */
  public shatterAt(x: number, y: number, z: number, count = 22) {
    this.clearWrap();
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.linkGeo, this.chainMat);
      m.scale.set(0.85, 0.55, 0.55);
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const rad = 0.35 + Math.random() * 0.35;
      m.position.set(x + Math.cos(ang) * rad, y + (Math.random() - 0.3) * 0.85, z + Math.sin(ang) * rad);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      this.scene.add(m);
      const speed = 4.5 + Math.random() * 5.5;
      this.shards.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(ang) * speed, 2.5 + Math.random() * 4.5, Math.sin(ang) * speed),
        rotVel: new THREE.Vector3((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18),
        life: 0.65,
      });
    }
  }

  public dispelChain(chain: ChasingChain) {
    chain.state = 2;
    chain.t = 0;
  }

  public clearAll() {
    this.chains.forEach((c) => this.scene.remove(c.group));
    this.chains = [];
    this.eruptions.forEach((e) => this.scene.remove(e.group));
    this.eruptions = [];
    this.shards.forEach((s) => this.scene.remove(s.mesh));
    this.shards = [];
    this.clearWrap();
  }

  /**
   * Advances all chasing chains & eruptions, returning events (hit/slash/block/parry).
   */
  public update(
    wd: number,
    time: number,
    astaX: number,
    astaZ: number,
    opts: {
      locked: boolean;
      invulnerable: boolean;
      dodging: boolean;
      slashing: boolean;
      slashTime: number;
      blocking: boolean;
      blockTime: number;
      canBlock: boolean;
    },
    callbacks: {
      onChainStartLaunch: () => void;
      onEruptionBurst: () => void;
      onSlashNullify: (x: number, y: number, z: number) => void;
      onBlockNullify: (x: number, y: number, z: number, perfectParry: boolean) => void;
      onHitAsta: (x: number, y: number, z: number, shouldWrap: boolean) => void;
    },
  ) {
    const targetWorld = _tmpTarget.set(astaZ, 1.25, -astaX);

    for (let i = this.chains.length - 1; i >= 0; i--) {
      const c = this.chains[i];
      c.t += wd;

      if (c.state === 0) {
        // Summoning wind-up: portal opens and chain tip coils out slightly
        const k = Math.min(1, c.t / 0.55);
        c.circle.scale.setScalar(Math.max(0.01, k));
        c.circle.rotation.z += wd * 5;
        if (c.circle.children[0]) {
          c.circle.children[0].rotation.z -= wd * 8;
          ((c.circle.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = k * 0.72;
        }
        (c.circle.material as THREE.MeshBasicMaterial).opacity = k * 0.9;
        c.tipGroup.visible = true;

        const windLen = 0.6 + k * 1.4;
        const baseDir = c.vel.clone().normalize();
        c.headPos.copy(c.origin).addScaledVector(baseDir, windLen);
        this.layoutSpine(c, time, windLen);

        if (c.t >= 0.55) {
          c.state = 1;
          c.t = 0;
          callbacks.onChainStartLaunch();
        }
      } else if (c.state === 1) {
        // Active 3D Homing Chase with serpentine slither!
        c.circle.rotation.z += wd * 8;
        if (c.circle.children[0]) c.circle.children[0].rotation.z -= wd * 11;
        const toAsta = targetWorld.clone().sub(c.headPos);
        const dist = toAsta.length();
        if (dist > 0.05) {
          toAsta.divideScalar(dist);
          const curDir = c.vel.clone().normalize();
          // Smooth steering toward Asta's live position
          const steerAlpha = Math.min(1, c.turnRate * wd);
          curDir.lerp(toAsta, steerAlpha).normalize();

          // Add organic side-to-side serpentine weave perpendicular to motion
          _tmpRight.set(-curDir.z, 0, curDir.x).normalize();
          const weave = Math.sin(c.t * c.waveFreq) * 0.36 * c.curveSign;
          const arcY = Math.cos(c.t * (c.waveFreq * 0.7)) * 0.14;
          curDir.addScaledVector(_tmpRight, weave * wd * 4).normalize();
          c.headPos.y = THREE.MathUtils.clamp(c.headPos.y + arcY * wd * 3, 0.75, 2.3);

          c.vel.copy(curDir).multiplyScalar(c.speed);
        }

        c.headPos.addScaledVector(c.vel, wd);
        const totalDist = c.headPos.distanceTo(c.origin);
        this.layoutSpine(c, time, Math.min(22, totalDist));

        // Collision check against Asta (head OR closest chain segment near Asta)
        if (!c.hit && !opts.locked) {
          const hitDist = this.minDistToPoint(c, targetWorld);
          if (hitDist < 1.35 && opts.slashing && opts.slashTime > 0.05 && opts.slashTime < 0.4) {
            c.hit = true;
            this.dispelChain(c);
            callbacks.onSlashNullify(c.headPos.x, c.headPos.y, c.headPos.z);
          } else if (hitDist < 1.15 && opts.blocking && opts.canBlock) {
            c.hit = true;
            const perfect = opts.blockTime <= 0.28;
            this.dispelChain(c);
            callbacks.onBlockNullify(c.headPos.x, c.headPos.y, c.headPos.z, perfect);
          } else if (hitDist < 0.85 && !opts.invulnerable && !opts.dodging) {
            c.hit = true;
            this.dispelChain(c);
            callbacks.onHitAsta(astaZ, 1.25, -astaX, true);
          }
        }

        if (c.t > 2.8) {
          this.dispelChain(c);
        }
      } else {
        // Dispel / shatter fade
        const fade = Math.max(0.01, 1 - c.t / 0.32);
        c.links.forEach((lk) => lk.scale.set(1.45 * fade, 0.92 * fade, 0.92 * fade));
        c.tipGroup.scale.setScalar(fade);
        (c.circle.material as THREE.MeshBasicMaterial).opacity = fade * 0.9;
        if (c.circle.children[0]) {
          ((c.circle.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = fade * 0.72;
        }
        if (c.t >= 0.32) {
          this.scene.remove(c.group);
          this.chains.splice(i, 1);
        }
      }
    }

    // Update Ground Chain Eruptions
    for (let i = this.eruptions.length - 1; i >= 0; i--) {
      const e = this.eruptions[i];
      e.t += wd;

      if (e.t < 0.85) {
        e.circle.rotation.z += wd * 4.5;
        if (e.circle.children[0]) e.circle.children[0].rotation.z -= wd * 7;
        const pulseOp = 0.35 + 0.35 * Math.sin(e.t * 24);
        (e.circle.material as THREE.MeshBasicMaterial).opacity = pulseOp;
        if (e.circle.children[0]) {
          ((e.circle.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = pulseOp * 0.8;
        }
        e.spikes.forEach((sk) => sk.scale.set(1, 0.05 + 0.1 * e.t, 1));
      } else {
        if (!e.erupted) {
          e.erupted = true;
          callbacks.onEruptionBurst();
        }
        const k = Math.min(1, (e.t - 0.85) / 0.12);
        const fade = e.t > 1.35 ? Math.max(0, 1 - (e.t - 1.35) / 0.25) : 1;
        e.spikes.forEach((sk, j) => {
          sk.scale.set(fade, Math.max(0.01, Math.max(0.16, k) * fade), fade);
          sk.children.forEach((ch, lIdx) => {
            if (lIdx < 8) {
              ch.position.x = Math.sin(lIdx * 1.1 + time * 8 + j) * 0.12;
            }
          });
        });
        (e.circle.material as THREE.MeshBasicMaterial).opacity = 0.85 * fade;
        if (e.circle.children[0]) {
          e.circle.children[0].rotation.z -= wd * 7;
          ((e.circle.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.65 * fade;
        }

        if (!e.hit && !opts.locked && e.t < 1.32) {
          const dist = Math.hypot(astaZ - e.x, -astaX - e.z);
          if (dist < 2.25 && opts.slashing && opts.slashTime > 0.05) {
            e.hit = true;
            e.t = 1.35;
            callbacks.onSlashNullify(e.x, 1.2, e.z);
          } else if (dist < 1.85 && opts.blocking && opts.canBlock) {
            e.hit = true;
            e.t = 1.35;
            callbacks.onBlockNullify(e.x, 1.2, e.z, opts.blockTime <= 0.28);
          } else if (dist < 1.65 && !opts.invulnerable && !opts.dodging) {
            e.hit = true;
            callbacks.onHitAsta(astaZ, 1.2, -astaX, false);
          }
        }
      }

      if (e.t > 1.62) {
        this.scene.remove(e.group);
        this.eruptions.splice(i, 1);
      }
    }

    // Update flying shattered chain-link debris
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const sh = this.shards[i];
      sh.life -= wd;
      sh.vel.y -= 15 * wd;
      sh.mesh.position.addScaledVector(sh.vel, wd);
      sh.mesh.rotation.x += sh.rotVel.x * wd;
      sh.mesh.rotation.y += sh.rotVel.y * wd;
      sh.mesh.rotation.z += sh.rotVel.z * wd;
      const sc = Math.max(0.01, sh.life / 0.65);
      sh.mesh.scale.set(0.85 * sc, 0.55 * sc, 0.55 * sc);
      if (sh.life <= 0 || sh.mesh.position.y < -0.2) {
        this.scene.remove(sh.mesh);
        this.shards.splice(i, 1);
      }
    }
  }

  private layoutSpine(c: ChasingChain, time: number, maxReach: number) {
    // Smoothly trace curved spine between origin and headPos using quadratic Bezier + travelling wave
    const mid = c.origin.clone().lerp(c.headPos, 0.5);
    const chord = c.headPos.clone().sub(c.origin);
    const len = Math.max(0.01, chord.length());
    _tmpRight.set(-chord.z / len, 0, chord.x / len);
    const bendAmp = Math.min(2.2, len * 0.2) * c.curveSign * Math.sin(c.t * 4.5 + 0.8);
    mid.addScaledVector(_tmpRight, bendAmp);
    mid.y += Math.sin(c.t * 6) * 0.35 + 0.25;

    c.tipGroup.position.copy(c.headPos);
    const tangentEnd = c.headPos.clone().sub(mid);
    if (tangentEnd.lengthSq() > 1e-5) {
      tangentEnd.normalize();
      _q1.setFromUnitVectors(_Z, tangentEnd);
      c.tipGroup.quaternion.copy(_q1);
    }

    const pPrev = new THREE.Vector3();
    const pCurr = new THREE.Vector3();
    const pNext = new THREE.Vector3();

    const activeCount = Math.min(LINK_COUNT, Math.max(4, Math.floor((maxReach / 19) * LINK_COUNT)));
    for (let i = 0; i < LINK_COUNT; i++) {
      const lk = c.links[i];
      if (i >= activeCount) {
        lk.visible = false;
        continue;
      }
      lk.visible = true;
      const u = i / Math.max(1, activeCount - 1);
      const uNext = Math.min(1, (i + 0.5) / Math.max(1, activeCount - 1));
      this.evalBezierWithWave(c.origin, mid, c.headPos, _tmpRight, u, time, c.curveSign, pCurr);
      this.evalBezierWithWave(c.origin, mid, c.headPos, _tmpRight, uNext, time, c.curveSign, pNext);

      lk.position.copy(pCurr);
      pPrev.copy(pNext).sub(pCurr);
      orientLink(lk, pPrev, i % 2 ? Math.PI / 2 : 0);
      c.spine[i].copy(pCurr);
    }
  }

  private evalBezierWithWave(
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    right: THREE.Vector3,
    u: number,
    time: number,
    sign: number,
    out: THREE.Vector3,
  ) {
    const inv = 1 - u;
    out
      .set(0, 0, 0)
      .addScaledVector(p0, inv * inv)
      .addScaledVector(p1, 2 * inv * u)
      .addScaledVector(p2, u * u);
    const envelope = Math.sin(Math.PI * u);
    const ripple = Math.sin(u * 14 - time * 16) * 0.28 * envelope * sign;
    out.addScaledVector(right, ripple);
    out.y += Math.cos(u * 11 - time * 12) * 0.14 * envelope;
  }

  private minDistToPoint(c: ChasingChain, pt: THREE.Vector3): number {
    let best = c.headPos.distanceTo(pt);
    for (let i = 0; i < LINK_COUNT; i++) {
      if (!c.links[i].visible) continue;
      const d = c.links[i].position.distanceTo(pt);
      if (d < best) best = d;
    }
    return best;
  }
}
