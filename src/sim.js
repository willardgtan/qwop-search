// Fast, rewindable control of the game's own physics world. No physics value is changed.
//   step(k)  one physics update without drawing, sound or menus
//   full(k)  one update through the game's own, unmodified update function (used to check results)
//   snap() / restore(s)  save the exact state of the world and go back to it
// Keys: 1 = Q, 2 = W, 4 = O, 8 = P, added together.
window.SIM = (() => {
  const g = __G, L = __L;
  const PARTS = ['torso', 'head', 'leftArm', 'leftCalf', 'leftFoot', 'leftForearm', 'leftThigh', 'rightArm', 'rightCalf', 'rightFoot', 'rightForearm', 'rightThigh'];
  const S = { n: 0 }; // updates since the reset
  let parts, floors, cam;

  function reset() {
    g.QDown = g.WDown = g.ODown = g.PDown = false;
    g.reset();
    parts = PARTS.map((n) => g[n]._components.get('physicsBody', false));
    floors = g.floorSprites.map((s) => s._components.get('physicsBody', false));
    S.n = 1;
    cam = g.world_camera.get_pos().x;
  }

  function full(k) {
    g.QDown = !!(k & 1);
    g.WDown = !!(k & 2);
    g.ODown = !!(k & 4);
    g.PDown = !!(k & 8);
    g.update(0.03333333333333333);
    S.n++;
    cam = g.world_camera.get_pos().x;
  }

  // Does what the game's update does to the physics, in the same order, and nothing else.
  function step(k) {
    const width = L.screenWidth, scale = L.worldScale, base = Math.floor(cam / width);
    for (let i = 0; i < floors.length; i++) {
      const x = ((base + i) * width) / scale, o = floors[i];
      if (x != o.getPosition().x) o.setPosition(x, o.getPosition().y);
    }
    if (!g.fallen) parts[1].applyTorque(-4 * (parts[1].getAngle() + 0.2));

    if (k & 1) {
      g.rightHip.setMotorSpeed(2.5);
      g.leftHip.setMotorSpeed(-2.5);
      g.rightShoulder.setMotorSpeed(-2);
      g.rightElbow.setMotorSpeed(-10);
      g.leftShoulder.setMotorSpeed(2);
      g.leftElbow.setMotorSpeed(-10);
    } else if (k & 2) {
      g.rightHip.setMotorSpeed(-2.5);
      g.leftHip.setMotorSpeed(2.5);
      g.rightShoulder.setMotorSpeed(2);
      g.rightElbow.setMotorSpeed(10);
      g.leftShoulder.setMotorSpeed(-2);
      g.leftElbow.setMotorSpeed(10);
    } else {
      g.rightHip.setMotorSpeed(0);
      g.leftHip.setMotorSpeed(0);
      g.leftShoulder.setMotorSpeed(0);
      g.rightShoulder.setMotorSpeed(0);
    }
    if (k & 4) {
      g.rightKnee.setMotorSpeed(2.5);
      g.leftKnee.setMotorSpeed(-2.5);
      g.leftHip.setLimits(-1, 1);
      g.rightHip.setLimits(-1.3, 0.7);
    } else if (k & 8) {
      g.rightKnee.setMotorSpeed(-2.5);
      g.leftKnee.setMotorSpeed(2.5);
      g.leftHip.setLimits(-1.5, 0.5);
      g.rightHip.setLimits(-0.8, 1.2);
    } else {
      g.rightKnee.setMotorSpeed(0);
      g.leftKnee.setMotorSpeed(0);
    }

    g.m_world.step(0.04, 5, 5);
    S.n++;
    const c = parts[0].getWorldCenter();
    if (!(c.y < -5) && !g.fallen) cam = (c.x + g.world_camera_offset) * scale;
  }

  // Copies everything reachable from the physics world, except links that lead out to the drawing code.
  const OUTSIDE = new Set(['m_listener', 'm_userData', 'm_contactListener', 'm_debugDraw', 'm_destructionListener', 'm_contactFilter']);
  function snap() {
    const seen = new Set([g.m_world]), stack = [g.m_world], out = [];
    const visit = (v) => {
      if (v !== null && typeof v === 'object' && !seen.has(v)) {
        seen.add(v);
        stack.push(v);
      }
    };
    while (stack.length) {
      const o = stack.pop();
      if (ArrayBuffer.isView(o)) out.push(o, null, o.slice());
      else if (Array.isArray(o)) {
        const copy = o.slice();
        out.push(o, 1, copy);
        copy.forEach(visit);
      } else {
        const names = Object.keys(o), values = new Array(names.length);
        for (let i = 0; i < names.length; i++) {
          values[i] = o[names[i]];
          if (!OUTSIDE.has(names[i])) visit(values[i]);
        }
        out.push(o, names, values);
      }
    }
    return { out, n: S.n, cam, fallen: g.fallen, jumped: g.jumped, landed: g.jumpLanded, score: g.score, high: g.highScore };
  }
  function restore(s) {
    const a = s.out;
    for (let i = 0; i < a.length; i += 3) {
      const o = a[i], names = a[i + 1], values = a[i + 2];
      if (names === null) o.set(values);
      else if (names === 1) {
        o.length = values.length;
        for (let j = 0; j < values.length; j++) o[j] = values[j];
      } else for (let j = 0; j < names.length; j++) o[names[j]] = values[j];
    }
    S.n = s.n;
    cam = s.cam;
    g.fallen = s.fallen;
    g.jumped = s.jumped;
    g.jumpLanded = s.landed;
    g.score = s.score;
    g.highScore = s.high;
  }

  function init() {
    if (!g.firstClick) {
      g.firstClick = true;
      g.scoreTime = 0;
      try {
        g.intro.destroy();
      } catch (e) {}
      g.blackSquare.set_pos({ x: -1e4, y: -1e4, z: 0 });
    }
    g.mute = true;
    reset();
  }

  return { g, S, init, reset, full, step, snap, restore, parts: () => parts, x: () => parts[0].getWorldCenter().x };
})();
