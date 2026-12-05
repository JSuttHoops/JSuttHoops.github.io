import * as THREE from '../third-party/three/three.module.min.js';
import { GLTFLoader } from '../third-party/three/loaders/GLTFLoader.js';

const clamp = THREE.MathUtils.clamp;
const backgroundMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Apply the pose in the character's facing direction, preserving each joint's bind orientation.
function joint(model, name) {
  const bone = model.getObjectByName(name);
  const bind = bone.quaternion.clone();
  const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  const inverse = parent.clone().invert();
  const angles = new THREE.Euler();
  const target = new THREE.Quaternion();
  return (x, y, z, blend) => {
    target.setFromEuler(angles.set(x, y, z)).premultiply(inverse).multiply(parent).multiply(bind);
    bone.quaternion.slerp(target, blend);
  };
}

export async function mountMii(plaza) {
  const field = plaza.querySelector('.mii-playfield');
  const figure = plaza.querySelector('.mii-figure');
  const shadow = plaza.querySelector('.mii-shadow');
  const tools = plaza.querySelector('.mii-tools');
  const guide = plaza.querySelector('#mii-guide');
  const portrait = figure.querySelector('img');
  const joints = plaza.querySelector('.mii-joints');
  const custom = {};
  for (const input of joints.querySelectorAll('input')) {
    const update = () => { custom[input.name] = THREE.MathUtils.degToRad(Number(input.value)); };
    input.addEventListener('input', update);
    update();
  }
  let renderPose;
  try {
    const { scene: model } = await new GLTFLoader().loadAsync('/assets/models/jacob.glb');
    const renderer = new THREE.WebGLRenderer({alpha:true, antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.domElement.setAttribute('aria-hidden', 'true');
    figure.append(renderer.domElement);
    const scene = new THREE.Scene();
    scene.add(model, new THREE.HemisphereLight(0xfffcf1, 0xdae8ef, 2.1));
    const key = new THREE.DirectionalLight(0xfff5e6, 1.85);
    key.position.set(-2, 4, 5);
    scene.add(key);
    model.updateMatrixWorld(true);
    const head = joint(model, 'Head');
    const arms = ['R','L'].map(side => joint(model, 'Arm_1_' + side));
    const elbows = ['R','L'].map(side => joint(model, 'Arm_2_' + side));
    const legs = ['R','L'].map(side => joint(model, 'Leg_1_' + side));
    const camera = new THREE.OrthographicCamera(-1, 1, 2.22, -.08, .01, 20);
    camera.position.z = 5;
    function resizeCanvas() {
      const {clientWidth:w,clientHeight:h} = figure;
      if (!w || !h) return;
      camera.right = 1.15*w/h;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      renderer.setSize(w,h,false);
    }
    new ResizeObserver(resizeCanvas).observe(figure);
    resizeCanvas();
    renderPose = (pose, t, lift, sway, gaze, blend) => {
      head(-gaze.y*.16, gaze.x*.40, sway*.12 + (pose==='custom' ? custom.headTilt : 0), blend);
      arms.forEach((arm,i) => {
        const sign = i ? 1 : -1;
        let raise = 0, bend = 0;
        if (pose === 'wave' && i === 0) { raise = 1.95; bend = .6 + Math.sin(t*8)*.35; }
        if (pose === 'cheer') { raise = 2.18; bend = .25; }
        if (pose === 'balance') raise = 1.22;
        if (pose === 'custom') raise = i ? custom.leftArm : custom.rightArm;
        arm(-lift*.16, 0, sign*(raise*(1-lift) + lift*.35) + sway*.23, blend);
        elbows[i](0,0,sign*bend*(1-lift),blend);
        legs[i](lift*.1,0,(pose==='balance' && i ? .64*(1-lift) : 0) + sway*.32 + sign*lift*.1,blend);
      });
      renderer.render(scene,camera);
    };
    renderer.render(scene,camera);
    portrait.hidden = true;
  } catch {
    tools.querySelector('[data-pose="custom"]').hidden = true;
    // Keep the illustrated Mii playable when the device cannot create a WebGL context.
    renderPose = (pose,t,lift,sway,gaze) => {
      const tilt = pose==='wave' ? Math.sin(t*7)*4 : pose==='balance' ? 11 : 0;
      portrait.style.transform = 'rotate('+(tilt+sway*6+gaze.x*2)+'deg) translateY('+
        (pose==='cheer' ? -Math.abs(Math.sin(t*4))*5 : 0)+'px)';
    };
  }

  tools.hidden = guide.hidden = false;
  const gaze = {x:0,y:0};
  let pose = backgroundMotion.matches ? 'idle' : 'wave';
  let greeting = pose==='wave';
  function choose(next) {
    pose = next;
    joints.hidden = pose !== 'custom';
    for (const b of tools.querySelectorAll('button')) b.setAttribute('aria-pressed',String(b.dataset.pose===next));
  }
  choose(pose);
  tools.addEventListener('click', e => {
    if (!e.target.dataset.pose) return;
    greeting = false;
    choose(e.target.dataset.pose);
  });
  let x=0, y=0, fall=0, swing=0, speed=0, lift=0;
  let drag=null, dragged=false;
  function limits() {
    return {x:Math.max(0,(field.clientWidth-figure.offsetWidth)/2-4),
      y:Math.max(0,field.clientHeight-figure.offsetHeight-60)};
  }
  figure.addEventListener('pointerdown', e => {
    if (drag || e.button!==0) return;
    drag={id:e.pointerId, px:e.clientX, py:e.clientY, x,y,lastX:e.clientX,lastTime:e.timeStamp};
    figure.setPointerCapture(e.pointerId);
    figure.classList.add('held');
    fall=0; dragged=false;
  });
  figure.addEventListener('pointermove', e => {
    if (drag?.id!==e.pointerId) return;
    const dx=e.clientX-drag.px, dy=e.clientY-drag.py, max=limits();
    dragged ||= Math.hypot(dx,dy)>4;
    x=clamp(drag.x+dx,-max.x,max.x);
    y=clamp(drag.y+24-dy,0,max.y);
    speed=clamp(speed+(e.clientX-drag.lastX)/Math.max(8,e.timeStamp-drag.lastTime)*.7,-4,4);
    drag.lastX=e.clientX; drag.lastTime=e.timeStamp;
  });
  function release(e) {
    if (drag?.id!==e.pointerId) return;
    drag=null; figure.classList.remove('held');
  }
  for (const event of ['pointerup','pointercancel','lostpointercapture']) figure.addEventListener(event,release);
  figure.addEventListener('click', e => {
    if (e.detail===0 || !dragged) { greeting=false; choose('wave'); }
  });
  window.addEventListener('pointermove', e => {
    if (e.pointerType==='touch') return;
    const box=figure.getBoundingClientRect();
    gaze.x=clamp((e.clientX-box.left-box.width/2)/Math.max(75,box.width),-1,1);
    gaze.y=clamp((box.top+box.height*.25-e.clientY)/Math.max(75,box.height*.65),-1,1);
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>{gaze.x=gaze.y=0;});
  new ResizeObserver(()=>{const max=limits();x=clamp(x,-max.x,max.x);y=Math.min(y,max.y);}).observe(field);
  let last=0, elapsed=0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || !field.getClientRects().length) return;
    const dt=Math.min(.033,(now-last)/1000);
    last=now; elapsed+=dt;
    if (greeting && elapsed>2.8) {greeting=false;choose('idle');}
    const blend=1-Math.exp(-dt*12);
    lift+=((drag?1:0)-lift)*blend;
    if (drag && !dragged) y+=(Math.min(limits().y,drag.y+24)-y)*blend;
    if (!drag && (y>0 || fall!==0)) {
      fall-=1550*dt; y+=fall*dt;
      if (y<=0) { y=0; fall=Math.abs(fall)>90 && !backgroundMotion.matches ? -fall*.22 : 0; }
    }
    speed+=(-swing*36-speed*7)*dt; swing=clamp(swing+speed*dt,-.46,.46);
    const sway=backgroundMotion.matches?0:swing;
    figure.style.transform='translate(calc(-50% + '+x+'px),'+(-y)+'px) rotate('+sway+'rad)';
    shadow.style.transform='translateX(calc(-50% + '+x+'px)) scale('+Math.max(.5,1-y/450)+')';
    renderPose(pose, backgroundMotion.matches ? .12 : elapsed, lift,sway,gaze,blend);
  }
  requestAnimationFrame(frame);
}
