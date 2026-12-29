// Runs Wesley Liao's trained agents: 71 numbers in, one score for each of 11 key combinations out.
// Same inputs and layers as his QWOP-RL project (256 and 128 units, with layer normalisation).
window.POLICY = (() => {
  const g = __G;
  const PARTS = ['torso', 'head', 'leftArm', 'leftCalf', 'leftFoot', 'leftForearm', 'leftThigh', 'rightArm', 'rightCalf', 'rightFoot', 'rightForearm', 'rightThigh'];
  const ORDER = ['head', 'joints', 'leftArm', 'leftCalf', 'leftFoot', 'leftForearm', 'leftThigh', 'rightArm', 'rightCalf', 'rightFoot', 'rightForearm', 'rightThigh', 'torso'];
  const JOINTS = ['leftAnkle', 'leftElbow', 'leftHip', 'leftKnee', 'leftShoulder', 'neck', 'rightAnkle', 'rightElbow', 'rightHip', 'rightKnee', 'rightShoulder'];
  const Q = 1, W = 2, O = 4, P = 8;
  const ACTIONS = [Q | W, Q | O, Q | P, Q, W | O, W | P, W, O | P, O, P, 0];

  // Angle, speed and position of each body part (positions relative to the torso), plus the joint angles.
  function observe() {
    const parts = SIM.parts(), torsoX = parts[0].getPosition().x, out = [];
    for (const name of ORDER) {
      if (name === 'joints') {
        for (const j of JOINTS) out.push(g[j].getJointAngle());
        continue;
      }
      const b = parts[PARTS.indexOf(name)], p = b.getPosition(), v = b.getLinearVelocity();
      out.push(b.getAngle(), v.x, v.y, p.x - torsoX, p.y);
    }
    return out;
  }

  function load(data) {
    const layers = data.action_value.map(([weights, bias, gain, shift]) => ({ rows: weights.length, cols: weights[0].length, w: Float64Array.from(weights.flat()), bias, gain, shift }));
    const act = () => {
      let h = observe();
      layers.forEach((l, n) => {
        const out = new Float64Array(l.rows);
        for (let i = 0; i < l.rows; i++) {
          let s = l.bias[i];
          for (let j = 0; j < l.cols; j++) s += l.w[i * l.cols + j] * h[j];
          out[i] = s;
        }
        if (n < layers.length - 1) {
          let mean = 0, sd = 0;
          for (const v of out) mean += v;
          mean /= out.length;
          for (const v of out) sd += (v - mean) ** 2;
          sd = Math.sqrt(sd / out.length + 1e-12);
          for (let j = 0; j < out.length; j++) out[j] = Math.max(0, ((out[j] - mean) / sd) * l.gain[j] + l.shift[j]);
        }
        h = out;
      });
      let top = 0;
      for (let i = 1; i < h.length; i++) if (h[i] > h[top]) top = i;
      return ACTIONS[top];
    };
    return { act };
  }

  // One whole race with the agent alone, choosing a key every `hold` updates.
  function race(agent, hold, max = 3600) {
    SIM.reset();
    const keys = [];
    let k = 0;
    while (keys.length < max) {
      if (keys.length % hold === 0) k = agent.act();
      SIM.step(k);
      keys.push(k);
      if (SIM.g.jumpLanded || SIM.g.fallen || SIM.x() > 1070) break;
    }
    return { finished: SIM.g.jumpLanded, updates: SIM.S.n, keys };
  }

  return { load, observe, race };
})();
